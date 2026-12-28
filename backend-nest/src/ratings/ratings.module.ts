import { Module } from "@nestjs/common";
import { RankingService } from "./ratings.service.js";

@Module({ providers: [RankingService], exports: [RankingService] })
export class RatingsModule {}
