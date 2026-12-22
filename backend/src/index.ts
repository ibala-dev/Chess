import http from "http";
import type { IncomingMessage, ServerResponse } from "http";
import { WebSocketServer } from "ws";
import { GameManager } from "./GameManager.js";
import { verifyToken, type AuthUser } from "./auth.js";
import { getProfile } from "./services/ProfileService.js";
import { searchUsers, upsertUser } from "./services/UserService.js";
import { getFriends, respond, sendRequest } from "./services/FriendService.js";

type AuthedRequest = IncomingMessage & { user?: AuthUser };

const json = (res: ServerResponse, status: number, body: object) => {
    res.writeHead(status, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Content-Type"
    });
    if (status === 204) res.end();
    else res.end(JSON.stringify(body));
};

const authUser = async (req: IncomingMessage) => {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    return token ? await verifyToken(token) : null;
};

const readBody = (req: IncomingMessage) =>
    new Promise<any>((resolve) => {
        let data = "";
        req.on("data", (chunk) => {
            data += chunk;
            if (data.length > 10_000) req.destroy();
        });
        req.on("end", () => {
            try {
                resolve(JSON.parse(data || "{}"));
            } catch {
                resolve({});
            }
        });
    });

const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") return json(res, 204, {});

    const url = new URL(req.url ?? "/", "http://localhost");
    const profileMatch = url.pathname.match(/^\/api\/profile\/([^/]+)$/);
    if (req.method === "GET" && profileMatch) {
    const user = await authUser(req);
    if (!user) return json(res, 401, { error: "Unauthorized" });

    await upsertUser(user.id, user.name);

    const profile = await getProfile(profileMatch[1]);

    if (!profile) {
        return json(res, 404, { error: "Profile not found" });
    }

    return json(res, 200, profile);
}

    try {
       if (req.method === "GET" && url.pathname === "/health") {
    return json(res, 200, {
        status: "healthy",
        service: "Chess Backend",
        timestamp: new Date().toISOString()
    });
}

        if (req.method === "GET" && url.pathname === "/api/users/search") {
            const user = await authUser(req);
            if (!user) return json(res, 401, { error: "Unauthorized" });

            await upsertUser(user.id, user.name);
            const q = (url.searchParams.get("q") ?? "").trim();
            if (q.length < 2) return json(res, 200, { users: [] });
            return json(res, 200, { users: await searchUsers(q, user.id) });
        }

        if (req.method === "GET" && url.pathname === "/api/friends") {
            const user = await authUser(req);
            if (!user) return json(res, 401, { error: "Unauthorized" });
            await upsertUser(user.id, user.name);
            return json(res, 200, await getFriends(user.id));
        }

        if (req.method === "POST" && url.pathname === "/api/friends/request") {
            const user = await authUser(req);
            if (!user) return json(res, 401, { error: "Unauthorized" });
            const body = await readBody(req);
            const result = await sendRequest(user.id, String(body.userId ?? ""));
            if (result !== "ok") return json(res, 400, { error: result });
            return json(res, 200, { ok: true });
        }

        if (req.method === "POST" && url.pathname === "/api/friends/respond") {
            const user = await authUser(req);
            if (!user) return json(res, 401, { error: "Unauthorized" });
            const body = await readBody(req);
            const done = await respond(user.id, String(body.id ?? ""), body.accept === true);
            if (!done) return json(res, 404, { error: "Request not found" });
            return json(res, 200, { ok: true });
        }
    } catch (err) {
        console.error("request failed", err);
        return json(res, 500, { error: "Server error" });
    }

    json(res, 404, { error: "Not found" });
});

const wss = new WebSocketServer({
    server,
    verifyClient: (
        { req }: { req: IncomingMessage },
        done: (ok: boolean, code?: number, message?: string) => void
    ) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const token = url.searchParams.get("token");
        if (!token) return done(false, 401, "Unauthorized");

        verifyToken(token)
            .then((user) => {
                if (!user) return done(false, 401, "Unauthorized");
                (req as AuthedRequest).user = user;
                done(true);
            })
            .catch((err) => {
                console.error("verifyToken failed", err);
                done(false, 401, "Unauthorized");
            });
    }
});

const gameManager = new GameManager();

wss.on("connection", (ws, req) => {
    const user = (req as AuthedRequest).user!;
    upsertUser(user.id, user.name).catch((err) => console.error("upsertUser failed", err));
    gameManager.addUser(ws, user.id, user.name);
    ws.on("close", () => gameManager.removeUser(ws));
});

const PORT = Number(process.env.PORT) || 8080;
server.listen(PORT, "0.0.0.0", () => console.log(`server on ${PORT}`));