import http from "http";
import type { IncomingMessage, ServerResponse } from "http";
import { WebSocketServer } from "ws";
import { GameManager } from "./GameManager.js";
import { verifyToken, type AuthUser } from "./auth.js";
import { getProfile } from "./services/ProfileService.js";

type AuthedRequest = IncomingMessage & { user?: AuthUser };

const json = (res: ServerResponse, status: number, body: object) => {
    res.writeHead(status, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization, Content-Type"
    });
    res.end(JSON.stringify(body));
};

const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") return json(res, 204, {});

    const url = new URL(req.url ?? "/", "http://localhost");
    const match = url.pathname.match(/^\/api\/profile\/([^/]+)$/);

    if (req.method === "GET" && match) {
        try {
            const header = req.headers.authorization ?? "";
            const token = header.startsWith("Bearer ") ? header.slice(7) : "";
            const user = token ? await verifyToken(token) : null;
            if (!user) return json(res, 401, { error: "Unauthorized" });

            const profile = await getProfile(decodeURIComponent(match[1]));
            if (!profile.name && profile.userId === user.id) profile.name = user.name;
            return json(res, 200, profile);
        } catch (err) {
            console.error("profile failed", err);
            return json(res, 500, { error: "Server error" });
        }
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
    gameManager.addUser(ws, user.id, user.name);
    ws.on("close", () => gameManager.removeUser(ws));
});

server.listen(8080, "0.0.0.0", () => console.log("server on 8080"));