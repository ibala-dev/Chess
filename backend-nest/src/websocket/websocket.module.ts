import { Module } from "@nestjs/common";
import { GamesModule } from "../games/games.module.js";
import { UsersModule } from "../users/users.module.js";
import { GameGateway } from "./game.gateway.js";

@Module({ imports: [GamesModule, UsersModule], providers: [GameGateway] })
export class WebsocketModule {}
