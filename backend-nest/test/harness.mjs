// Needs a local PostgreSQL (never point this at production). PG_URL = server URL without a database name.
import { execFileSync, spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import WebSocket from "ws";

const PG = process.env.PG_URL ?? "postgresql://postgres:pg@127.0.0.1:5432";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(PG)) throw new Error("e2e tests only run against a local database");
const root = fileURLToPath(new URL("..", import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function start({ entry = `${root}dist/main.js`, db = "chess_e2e", port = 8097, env = {} } = {}) {
    const psql = (database, ...args) =>
        execFileSync("psql", [`${PG}/${database}`, "-qv", "ON_ERROR_STOP=1", ...args], { stdio: "pipe" });
    psql("postgres", "-c", `DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
    psql("postgres", "-c", `CREATE DATABASE ${db}`);
    for (const dir of readdirSync(`${root}prisma/migrations`).sort()) {
        if (!dir.endsWith(".toml")) psql(db, "-f", `${root}prisma/migrations/${dir}/migration.sql`);
    }

    const { publicKey, privateKey } = await generateKeyPair("EdDSA", { extractable: true });
    const jwk = { ...(await exportJWK(publicKey)), kid: "t", alg: "EdDSA" };
    const jwks = http.createServer((_q, s) => s.end(JSON.stringify({ keys: [jwk] })));
    await new Promise((r) => jwks.listen(0, "127.0.0.1", r));
    const issuer = `http://127.0.0.1:${jwks.address().port}`;

    const log = [];
    const child = spawn("node", [entry], {
        env: { ...process.env, PORT: String(port), DATABASE_URL: `${PG}/${db}`, NEON_AUTH_URL: `${issuer}/db/auth`, ...env }
    });
    for (const s of [child.stdout, child.stderr]) s.on("data", (d) => log.push(String(d)));

    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; ; i++) {
        if (await fetch(`${base}/health`).then((r) => r.ok, () => false)) break;
        if (i > 100 || child.exitCode !== null) throw new Error("server did not start\n" + log.join(""));
        await sleep(100);
    }

    const token = (sub, name, { expires = "1h", audience = issuer } = {}) =>
        new SignJWT({ name }).setProtectedHeader({ alg: "EdDSA", kid: "t" }).setSubject(sub)
            .setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime(expires).sign(privateKey);

    const api = async (path, { user, method = "GET", body, headers = {} } = {}) => {
        const h = { ...headers };
        if (user) h.authorization = `Bearer ${await token(user, user.toUpperCase())}`;
        const res = await fetch(base + path, { method, headers: h, body });
        const text = await res.text();
        return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
    };

    const open = (query, options) =>
        new Promise((resolve) => {
            const ws = new WebSocket(`ws://127.0.0.1:${port}/${query}`, options);
            ws.on("open", () => resolve({ ws, status: 101 }));
            ws.on("unexpected-response", (_r, res) => resolve({ status: res.statusCode }));
            ws.on("error", () => {});
        });

    const connect = async (user) => {
        const { ws } = await open(`?token=${await token(user, user.toUpperCase())}`);
        const c = { user, ws, all: [], unread: [] };
        ws.on("message", (d) => { const m = JSON.parse(d); c.all.push(m); c.unread.push(m); });
        c.send = (type, payload) => ws.send(JSON.stringify(payload ? { type, payload } : { type }));
        c.next = async (type, timeout = 5000) => {
            for (const end = Date.now() + timeout; Date.now() < end; await sleep(10)) {
                const i = c.unread.findIndex((m) => m.type === type);
                if (i >= 0) return c.unread.splice(i, 1)[0].payload;
            }
            throw new Error(`${user}: timed out waiting for ${type}; got ${c.unread.map((m) => m.type)}`);
        };
        return c;
    };

    const stop = async () => {
        if (child.exitCode === null) {
            const exited = new Promise((r) => child.once("exit", r));
            child.kill("SIGTERM");
            await exited;
        }
        jwks.close();
    };

    return { api, open, connect, token, stop, child, log, psql: (sql) => psql(db, "-tAc", sql).toString().trim() };
}

/** Matchmake two users; returns [white, black]. */
export async function match(a, b, minutes = 10) {
    a.send("find-match", { minutes });
    await a.next("queued");
    b.send("find-match", { minutes });
    await b.next("queued");
    const ia = await a.next("init-game", 8000);
    await b.next("init-game");
    return ia.color === "white" ? [a, b] : [b, a];
}

/** Play coordinate moves such as "e2e4" alternately, waiting for each broadcast. */
export async function play(white, black, moves) {
    for (const [i, m] of moves.split(" ").entries()) {
        (i % 2 ? black : white).send("move", { from: m.slice(0, 2), to: m.slice(2, 4), ...(m[4] && { promotion: m[4] }) });
        await white.next("move");
        await black.next("move");
    }
}

export const MATE = "e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7";
export const STALEMATE = "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6";
