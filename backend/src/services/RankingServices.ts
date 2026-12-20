import { Prisma, PrismaClient } from "@prisma/client";
import type { MatchDetails } from "../types/MatchDetails.js";
import { ratingDelta } from "../utils/elo.js";

const VALID_MINUTES = new Set([10, 15, 30]);
const VALID_RESULTS = new Set(["WHITE_WIN", "BLACK_WIN", "DRAW"]);

export type CompleteGameResult =
    | {
          status: "updated";
          whiteRating: number;
          blackRating: number;
          whiteChange: number;
          blackChange: number;
      }
    | { status: "duplicate" };

type Outcome = "win" | "loss" | "draw";

/** Prisma update fragment for wins / losses / draws. */
function outcomeCounter(outcome: Outcome) {
    if (outcome === "win") return { wins: { increment: 1 } };
    if (outcome === "loss") return { losses: { increment: 1 } };
    return { draws: { increment: 1 } };
}

export class RankingService {
    constructor(private readonly prisma: PrismaClient = new PrismaClient()) {}


    async completeGame(details: MatchDetails): Promise<CompleteGameResult> {
        const { gameId, whitePlayerId, blackPlayerId, minutes, result } = details;

        if (typeof gameId !== "string" || gameId.length === 0) {
            throw new Error("Invalid game id");
        }
        if (!VALID_MINUTES.has(minutes)) {
            throw new Error("Invalid time control");
        }
        if (whitePlayerId === blackPlayerId) {
            throw new Error("Players must be different");
        }
        if (!VALID_RESULTS.has(result)) {
            throw new Error("Invalid match result");
        }

        try {
            return await this.prisma.$transaction(async (tx) => {

                await tx.playerRanking.createMany({
                    data: [
                        { userId: whitePlayerId, minutes },
                        { userId: blackPlayerId, minutes }
                    ],
                    skipDuplicates: true
                });

                const [firstId, secondId] = [whitePlayerId, blackPlayerId].sort();
                await tx.$executeRaw`
                    SELECT id FROM "PlayerRanking"
                    WHERE "userId" IN (${firstId}, ${secondId}) AND minutes = ${minutes}
                    ORDER BY "userId"
                    FOR UPDATE
                `;
                const existing = await tx.matchHistory.findUnique({
                    where: { id: gameId },
                    select: { id: true }
                });
                if (existing) return { status: "duplicate" as const };
                const rows = await tx.playerRanking.findMany({
                    where: { userId: { in: [whitePlayerId, blackPlayerId] }, minutes }
                });
                const white = rows.find((r) => r.userId === whitePlayerId);
                const black = rows.find((r) => r.userId === blackPlayerId);
                if (!white || !black) throw new Error("Ranking rows missing");
                const whiteScore = result === "WHITE_WIN" ? 1 : result === "DRAW" ? 0.5 : 0;
                const blackScore = 1 - whiteScore;

                const whiteChange = ratingDelta(white.rating, black.rating, whiteScore, white.gamesPlayed);
                const blackChange = ratingDelta(black.rating, white.rating, blackScore, black.gamesPlayed);
                const newWhiteRating = white.rating + whiteChange;
                const newBlackRating = black.rating + blackChange;

                const whiteOutcome: Outcome =
                    result === "WHITE_WIN" ? "win" : result === "DRAW" ? "draw" : "loss";
                const blackOutcome: Outcome =
                    result === "BLACK_WIN" ? "win" : result === "DRAW" ? "draw" : "loss";
                await tx.matchHistory.create({
                    data: {
                        id: gameId,
                        whitePlayerId,
                        blackPlayerId,
                        minutes,
                        result,
                        winnerId:
                            result === "WHITE_WIN"
                                ? whitePlayerId
                                : result === "BLACK_WIN"
                                  ? blackPlayerId
                                  : null
                    }
                });

                await tx.playerRanking.update({
                    where: { id: white.id },
                    data: {
                        rating: newWhiteRating,
                        gamesPlayed: { increment: 1 },
                        ...outcomeCounter(whiteOutcome)
                    }
                });

                await tx.playerRanking.update({
                    where: { id: black.id },
                    data: {
                        rating: newBlackRating,
                        gamesPlayed: { increment: 1 },
                        ...outcomeCounter(blackOutcome)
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
                    status: "updated" as const,
                    whiteRating: newWhiteRating,
                    blackRating: newBlackRating,
                    whiteChange,
                    blackChange
                };
            });
        } catch (err) {
            // Only treat a duplicate MatchHistory insert as "already processed"
            if (
                err instanceof Prisma.PrismaClientKnownRequestError &&
                err.code === "P2002" &&
                String(err.meta?.modelName ?? err.meta?.target ?? "").includes("MatchHistory")
            ) {
                return { status: "duplicate" };
            }
            throw err;
        }
    }

    async getLeaderboard(minutes: number, limit = 50, minGames = 5) {
        if (!VALID_MINUTES.has(minutes)) throw new Error("Invalid time control");
        const take = Math.min(Math.max(limit, 1), 100);

        const rows = await this.prisma.playerRanking.findMany({
            where: { minutes, gamesPlayed: { gte: minGames } },
            orderBy: [{ rating: "desc" }, { gamesPlayed: "desc" }],
            take,
            select: {
                userId: true,
                rating: true,
                gamesPlayed: true,
                wins: true,
                losses: true,
                draws: true
            }
        });

        return rows.map((r, i) => ({ rank: i + 1, ...r }));
    }

    async getPlayerRanking(userId: string, minutes: number, minGames = 5) {
        if (!VALID_MINUTES.has(minutes)) throw new Error("Invalid time control");

        const ranking = await this.prisma.playerRanking.findUnique({
            where: { userId_minutes: { userId, minutes } }
        });
        if (!ranking) return null;

        // only ranked once the player has enough games
        const rank =
            ranking.gamesPlayed >= minGames
                ? (await this.prisma.playerRanking.count({
                      where: { minutes, gamesPlayed: { gte: minGames }, rating: { gt: ranking.rating } }
                  })) + 1
                : null;

        return { ...ranking, rank, provisional: ranking.gamesPlayed < 20 };
    }
    async getRatingHistory(userId: string, minutes: number, limit = 100) {
        if (!VALID_MINUTES.has(minutes)) throw new Error("Invalid time control");

        const rows = await this.prisma.ratingHistory.findMany({
            where: { userId, minutes },
            orderBy: { createdAt: "desc" }, 
            take: Math.min(Math.max(limit, 1), 500)
        });
        return rows.reverse(); 
    }
    async getRecentMatches(userId: string, limit = 20) {
        return this.prisma.matchHistory.findMany({
            where: { OR: [{ whitePlayerId: userId }, { blackPlayerId: userId }] },
            orderBy: { createdAt: "desc" }, 
            take: Math.min(Math.max(limit, 1), 100)
        });
    }
}

export const rankingService = new RankingService();
