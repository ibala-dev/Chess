import type { PrismaClient } from "../generated/prisma/client.js";
import { prisma as sharedPrisma } from "../utils/db.js";
import { ratingDelta } from "../utils/elo.js";
import type { MatchDetails } from "../types/MatchDetails.js";

const VALID_MINUTES = new Set([10, 15, 30]);

export type CompleteGameOutcome =
    | { status: "duplicate" }
    | {
          status: "updated";
          whiteRating: number;
          blackRating: number;
          whiteChange: number;
          blackChange: number;
      };

const outcomeStats = (score: number) =>
    score === 1
        ? { wins: { increment: 1 } }
        : score === 0
          ? { losses: { increment: 1 } }
          : { draws: { increment: 1 } };

export class RankingService {
    constructor(private readonly prisma: PrismaClient = sharedPrisma) {}

    async completeGame(details: MatchDetails): Promise<CompleteGameOutcome> {
        const { gameId, whitePlayerId, blackPlayerId, whiteName, blackName, minutes, result } =
            details;

        if (!VALID_MINUTES.has(minutes)) throw new Error("Invalid time control");
        if (whitePlayerId === blackPlayerId) throw new Error("Players must be different");
        if (result !== "WHITE_WIN" && result !== "BLACK_WIN" && result !== "DRAW") {
            throw new Error("Invalid match result");
        }

        return this.prisma.$transaction(
            async (tx): Promise<CompleteGameOutcome> => {
                const inserted = await tx.matchHistory.createMany({
                    data: [
                        {
                            id: gameId,
                            whitePlayerId,
                            blackPlayerId,
                            whiteName: whiteName ?? null,
                            blackName: blackName ?? null,
                            minutes,
                            result,
                            winnerId:
                                result === "WHITE_WIN"
                                    ? whitePlayerId
                                    : result === "BLACK_WIN"
                                      ? blackPlayerId
                                      : null
                        }
                    ],
                    skipDuplicates: true
                });
                if (inserted.count === 0) return { status: "duplicate" };
                await tx.playerRanking.createMany({
                    data: [
                        { userId: whitePlayerId, minutes },
                        { userId: blackPlayerId, minutes }
                    ],
                    skipDuplicates: true
                });

                await tx.$queryRaw`
                    SELECT id FROM "PlayerRanking"
                    WHERE "userId" IN (${whitePlayerId}, ${blackPlayerId}) AND minutes = ${minutes}
                    ORDER BY "userId"
                    FOR UPDATE
                `;
                const white = await tx.playerRanking.findUniqueOrThrow({
                    where: { userId_minutes: { userId: whitePlayerId, minutes } }
                });
                const black = await tx.playerRanking.findUniqueOrThrow({
                    where: { userId_minutes: { userId: blackPlayerId, minutes } }
                });

                const whiteScore = result === "WHITE_WIN" ? 1 : result === "DRAW" ? 0.5 : 0;
                const blackScore = 1 - whiteScore;

                const whiteChange = ratingDelta(white.rating, black.rating, whiteScore, white.gamesPlayed);
                const blackChange = ratingDelta(black.rating, white.rating, blackScore, black.gamesPlayed);
                const newWhiteRating = white.rating + whiteChange;
                const newBlackRating = black.rating + blackChange;

                await tx.playerRanking.update({
                    where: { id: white.id },
                    data: {
                        rating: newWhiteRating,
                        gamesPlayed: { increment: 1 },
                        ...outcomeStats(whiteScore)
                    }
                });
                await tx.playerRanking.update({
                    where: { id: black.id },
                    data: {
                        rating: newBlackRating,
                        gamesPlayed: { increment: 1 },
                        ...outcomeStats(blackScore)
                    }
                });

                await tx.ratingHistory.createMany({
                    data: [
                        {
                            userId: whitePlayerId,
                            gameId,
                            minutes,
                            oldRating: white.rating,
                            newRating: newWhiteRating,
                            change: whiteChange
                        },
                        {
                            userId: blackPlayerId,
                            gameId,
                            minutes,
                            oldRating: black.rating,
                            newRating: newBlackRating,
                            change: blackChange
                        }
                    ]
                });

                return {
                    status: "updated",
                    whiteRating: newWhiteRating,
                    blackRating: newBlackRating,
                    whiteChange,
                    blackChange
                };
            },
            { maxWait: 10_000, timeout: 15_000 }
        );
    }
}

export const rankingService = new RankingService();