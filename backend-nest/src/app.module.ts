import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "./auth/auth.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { FriendsModule } from "./friends/friends.module.js";
import { GamesModule } from "./games/games.module.js";
import { HealthController } from "./health/health.controller.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { UsersModule } from "./users/users.module.js";
import { RealtimeModule } from "./websocket/realtime.module.js";
import { WebsocketModule } from "./websocket/websocket.module.js";

@Module({
    imports: [
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
        DatabaseModule,
        AuthModule,
        RealtimeModule,
        NotificationsModule,
        UsersModule,
        FriendsModule,
        GamesModule,
        WebsocketModule
    ],
    controllers: [HealthController],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
})
export class AppModule {}
