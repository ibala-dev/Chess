import { Controller, Get, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard.js";
import { GameManager } from "./game-manager.service.js";

@Controller("api/games")
@UseGuards(AuthGuard)
export class GamesController {
    constructor(private readonly games: GameManager) {}

    @Get("live")
    live() {
        return { games: this.games.liveGames() };
    }
}
