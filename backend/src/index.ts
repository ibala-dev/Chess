import { WebSocketServer } from "ws";
import type { IncomingMessage } from "http";
import { GameManager } from "./GameManager.js";
import { verifyToken, type AuthUser } from "./auth.js";

type AuthedRequest = IncomingMessage & { user?: AuthUser };

const wss = new WebSocketServer({
    host: "0.0.0.0",
    port: 8080,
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