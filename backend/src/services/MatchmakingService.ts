import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_RATING } from "../utils/elo.js";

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

export class MatchmakingService {
    private queues = new Map<number, Map<string, QueueEntry>>();
    private userQueue = new Map<string, number>(); 
    private timer: NodeJS.Timeout | null = null;

    constructor(
        private readonly onMatch: OnMatch,
        private readonly prisma: PrismaClient = new PrismaClient()
    ) {
        for (const m of VALID_MINUTES) this.queues.set(m, new Map());
    }

    start() {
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

        // re-check after the await: the user may have joined twice quickly
        if (this.userQueue.has(userId)) return;

        this.queues.get(minutes)!.set(userId, {
            userId,
            rating: ranking?.rating ?? DEFAULT_RATING,
            joinedAt: Date.now()
        });
        this.userQueue.set(userId, minutes);
    }

    /** Call on cancel, disconnect, or when the user starts a game. */
    leave(userId: string) {
        const minutes = this.userQueue.get(userId);
        if (minutes === undefined) return;
        this.queues.get(minutes)?.delete(userId);
        this.userQueue.delete(userId);
    }

    private windowFor(entry: QueueEntry, now: number): number {
        const steps = Math.floor((now - entry.joinedAt) / WIDEN_EVERY_MS);
        return Math.min(MAX_WINDOW, BASE_WINDOW + steps * WIDEN_STEP);
    }

    private tick() {
        const now = Date.now();
        for (const [minutes, queue] of this.queues) {
            if (queue.size < 2) continue;

            // longest-waiting players get first pick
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
                    // match if the pair is within either player's current window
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
        this.onMatch({
            gameId: randomUUID(),
            whitePlayerId: aIsWhite ? a.userId : b.userId,
            blackPlayerId: aIsWhite ? b.userId : a.userId,
            minutes
        });
    }
}
