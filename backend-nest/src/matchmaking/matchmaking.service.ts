import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { DEFAULT_RATING } from "../ratings/elo.js";

const VALID_MINUTES = new Set([10, 15, 30]);

const BASE_WINDOW = 75;
const WIDEN_STEP = 25;
const WIDEN_EVERY_MS = 3000;
const MAX_WINDOW = 500;
const TICK_MS = 1000;

interface QueueEntry {
    userId: string;
    rating: number;
    joinedAt: number;
}

export interface MatchFound {
    gameId: string;
    whitePlayerId: string;
    blackPlayerId: string;
    minutes: number;
}

type OnMatch = (match: MatchFound) => void;

@Injectable()
export class MatchmakingService {
    private onMatch: OnMatch = () => {};
    private queues = new Map<number, Map<string, QueueEntry>>();
    private userQueue = new Map<string, number>();
    private timer: NodeJS.Timeout | null = null;

    constructor(private readonly prisma: PrismaService) {
        for (const minutes of VALID_MINUTES) this.queues.set(minutes, new Map());
    }

    start(onMatch: OnMatch) {
        this.onMatch = onMatch;
        if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    async join(userId: string, minutes: number) {
        if (!VALID_MINUTES.has(minutes)) throw new Error("Invalid time control");
        if (this.userQueue.has(userId)) throw new Error("Already in queue");

        const ranking = await this.prisma.playerRanking.findUnique({
            where: { userId_minutes: { userId, minutes } }
        });

        if (this.userQueue.has(userId)) throw new Error("Already in queue");

        this.enqueue(
            { userId, rating: ranking?.rating ?? DEFAULT_RATING, joinedAt: Date.now() },
            minutes
        );
    }

    /** Call on cancel, disconnect, or when the user starts a game. */
    leave(userId: string) {
        const minutes = this.userQueue.get(userId);
        if (minutes === undefined) return;
        this.queues.get(minutes)?.delete(userId);
        this.userQueue.delete(userId);
    }

    private enqueue(entry: QueueEntry, minutes: number) {
        this.queues.get(minutes)!.set(entry.userId, entry);
        this.userQueue.set(entry.userId, minutes);
    }

    private windowFor(entry: QueueEntry, now: number): number {
        const steps = Math.floor((now - entry.joinedAt) / WIDEN_EVERY_MS);
        return Math.min(MAX_WINDOW, BASE_WINDOW + steps * WIDEN_STEP);
    }

    private tick() {
        const now = Date.now();
        for (const [minutes, queue] of this.queues) {
            if (queue.size < 2) continue;

            const waiting = [...queue.values()].sort((a, b) => a.joinedAt - b.joinedAt);
            const taken = new Set<string>();

            for (const a of waiting) {
                if (taken.has(a.userId)) continue;
                const windowA = this.windowFor(a, now);

                let best: QueueEntry | null = null;
                let bestDiff = Infinity;

                for (const b of waiting) {
                    if (b.userId === a.userId || taken.has(b.userId)) continue;
                    const diff = Math.abs(a.rating - b.rating);

                    const allowed = Math.max(windowA, this.windowFor(b, now));
                    if (diff <= allowed && diff < bestDiff) {
                        best = b;
                        bestDiff = diff;
                    }
                }

                if (best) {
                    taken.add(a.userId);
                    taken.add(best.userId);
                    this.pair(a, best, minutes);
                }
            }
        }
    }

    private pair(a: QueueEntry, b: QueueEntry, minutes: number) {
        this.leave(a.userId);
        this.leave(b.userId);

        const aIsWhite = Math.random() < 0.5;
        try {
            this.onMatch({
                gameId: randomUUID(),
                whitePlayerId: aIsWhite ? a.userId : b.userId,
                blackPlayerId: aIsWhite ? b.userId : a.userId,
                minutes
            });
        } catch (err) {
            console.error("onMatch failed, returning players to the queue", err);
            this.enqueue(a, minutes);
            this.enqueue(b, minutes);
        }
    }
}
