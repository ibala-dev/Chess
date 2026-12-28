import type { INestApplication } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";
import type { IncomingMessage } from "node:http";
import { WebSocketServer } from "ws";
import type { AuthService, AuthUser } from "../auth/auth.service.js";

export type AuthedRequest = IncomingMessage & { user?: AuthUser };

/**
 * Native `ws` on the HTTP server, like the old backend: any path is accepted and
 * the token (`?token=`) is verified before the upgrade. URLs are never logged.
 */
export class ChessWsAdapter extends WsAdapter {
    constructor(
        private readonly nestApp: INestApplication,
        private readonly auth: AuthService,
        private readonly allowedOrigins: string[]
    ) {
        super(nestApp);
    }

    override create(): any {
        return new WebSocketServer({
            server: this.nestApp.getHttpServer(),
            maxPayload: 16 * 1024,
            verifyClient: (
                { req, origin }: { req: IncomingMessage; origin: string },
                done: (ok: boolean, code?: number, message?: string) => void
            ) => {
                if (this.allowedOrigins.length && origin && !this.allowedOrigins.includes(origin)) {
                    return done(false, 403, "Forbidden");
                }
                const token = new URL(req.url ?? "/", "http://localhost").searchParams.get("token");
                if (!token) return done(false, 401, "Unauthorized");

                this.auth
                    .verifyToken(token)
                    .then((user) => {
                        if (!user) return done(false, 401, "Unauthorized");
                        (req as AuthedRequest).user = user;
                        done(true);
                    })
                    .catch(() => done(false, 401, "Unauthorized"));
            }
        });
    }
}
