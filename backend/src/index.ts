import http from "http";
import type { IncomingMessage, ServerResponse } from "http";
import { WebSocketServer } from "ws";
import { GameManager } from "./GameManager.js";
import { verifyToken, type AuthUser } from "./auth.js";
import { getProfile } from "./services/ProfileService.js";
import { searchUsers, upsertUser } from "./services/UserService.js";

type AuthedRequest = IncomingMessage & { user?: AuthUser };

const json = (res: ServerResponse, status: number, body: object) => {
    res.writeHead(status, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization, Content-Type"
    });
    res.end(JSON.stringify(body));
};

const authUser = async (req: IncomingMessage) => {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    return token ? await verifyToken(token) : null;
};

const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") return json(res, 204, {});

    const url = new URL(req.url ?? "/", "http://localhost");
    const profileMatch = url.pathname.match(/^\/api\/profile\/([^/]+)$/);

    try {
        if (req.method === "GET" && profileMatch) {
            const user = await authUser(req);
            if (!user) return json(res, 401, { error: "Unauthorized" });

            const profile = await getProfile(decodeURIComponent(profileMatch[1]));
            if (!profile.name && profile.userId === user.id) profile.name = user.name;
            return json(res, 200, profile);
        }

        if (req.method === "GET" && url.pathname === "/api/users/search") {
            const user = await authUser(req);
            if (!user) return json(res, 401, { error: "Unauthorized" });

            await upsertUser(user.id, user.name);
            const q = (url.searchParams.get("q") ?? "").trim();
            if (q.length < 2) return json(res, 200, { users: [] });
            return json(res, 200, { users: await searchUsers(q, user.id) });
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
    console.log("player connected:", user.id);
    upsertUser(user.id, user.name).catch((err) => console.error("upsertUser failed", err));
    gameManager.addUser(ws, user.id, user.name);
    ws.on("close", () => gameManager.removeUser(ws));
});

server.listen(8080, "0.0.0.0", () => console.log("server on 8080"));