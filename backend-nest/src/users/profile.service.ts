import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { DEFAULT_RATING } from "../ratings/elo.js";

const TIME_CONTROLS = [10, 15, 30];

@Injectable()
export class ProfileService {
    constructor(private readonly prisma: PrismaService) {}

    async getProfile(userId: string) {
        const ratings = [];

        for (const minutes of TIME_CONTROLS) {
            const row = await this.prisma.playerRanking.findUnique({
                where: { userId_minutes: { userId, minutes } }
            });

            const rows = await this.prisma.ratingHistory.findMany({
                where: { userId, minutes },
                orderBy: { createdAt: "desc" },
                take: 30
            });
            rows.reverse();
            const history: number[] = [];
            if (rows.length > 0) history.push(rows[0].oldRating);
            for (const r of rows) history.push(r.newRating);

            const last = rows.length > 0 ? rows[rows.length - 1] : null;

            ratings.push({
                minutes,
                rating: row?.rating ?? DEFAULT_RATING,
                lastChange: last ? last.change : 0,
                gamesPlayed: row?.gamesPlayed ?? 0,
                wins: row?.wins ?? 0,
                losses: row?.losses ?? 0,
                draws: row?.draws ?? 0,
                history
            });
        }

        const where = { OR: [{ whitePlayerId: userId }, { blackPlayerId: userId }] };
        const total = await this.prisma.matchHistory.count({ where });
        const matches = await this.prisma.matchHistory.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: 20,
            include: { ratingChanges: { where: { userId } } }
        });


        const counts = await this.prisma.move.groupBy({
            by: ["gameId"],
            where: { gameId: { in: matches.map((m) => m.id) } },
            _count: { _all: true }
        });
        const plies = new Map(counts.map((c) => [c.gameId, c._count._all]));

        const games = matches.map((m) => {
            const iAmWhite = m.whitePlayerId === userId;
            const outcome =
                m.result === "DRAW"
                    ? "draw"
                    : (m.result === "WHITE_WIN") === iAmWhite
                      ? "win"
                      : "loss";
            const rc = m.ratingChanges[0];
            return {
                id: m.id,
                minutes: m.minutes,
                whiteName: m.whiteName ?? "Player",
                blackName: m.blackName ?? "Player",
                iAmWhite,
                outcome,
                change: rc ? rc.change : 0,
                moves: Math.ceil((plies.get(m.id) ?? 0) / 2),
                date: m.createdAt
            };
        });

        let name: string | null = null;
        if (matches.length > 0) {
            const m = matches[0];
            name = m.whitePlayerId === userId ? m.whiteName : m.blackName;
        }

        return { userId, name, ratings, totalGames: total, games };
    }
}
