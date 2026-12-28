import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { AuthService } from "./auth/auth.service.js";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { cors, jsonBody } from "./common/http.middleware.js";
import { loadEnv } from "./config/env.js";
import { ChessWsAdapter } from "./websocket/chess-ws.adapter.js";

export async function createApp() {
    const env = loadEnv();
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });

    // Render terminates TLS in front of the app: trust one proxy hop for client IPs.
    app.set("trust proxy", 1);
    app.set("etag", false);
    app.disable("x-powered-by");

    app.use(cors(env.corsOrigins), jsonBody);
    app.useGlobalFilters(new ApiExceptionFilter());
    app.useWebSocketAdapter(new ChessWsAdapter(app, app.get(AuthService), env.corsOrigins));
    app.enableShutdownHooks();
    return app;
}
