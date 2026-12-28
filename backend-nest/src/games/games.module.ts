import { Module } from "@nestjs/common";
import { MatchmakingService } from "../matchmaking/matchmaking.service.js";
import { RatingsModule } from "../ratings/ratings.module.js";
import { SpectatorsService } from "../spectators/spectators.service.js";
import { GameManager } from "./game-manager.service.js";
import { GamesController } from "./games.controller.js";

@Module({
    imports: [RatingsModule],
    controllers: [GamesController],
    providers: [GameManager, MatchmakingService, SpectatorsService],
    exports: [GameManager]
})
export class GamesModule {}
