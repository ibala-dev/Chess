import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import type WebSocket from "ws";
import type { Game, Winner } from "../games/game.js";
import { send } from "../websocket/send.js";

const KEEP_FINISHED_MS = 5 * 60_000;
const MAX_FINISHED = 500;

/**
 * Read-only rooms. Spectators are never attached to a Game as players, so
 * move and resign messages from them cannot find a game to act on.
 */
@Injectable()
export class SpectatorsService implements OnModuleDestroy {
    private rooms = new Map<string, Map<WebSocket, string>>();
    private watching = new Map<WebSocket, { gameId: string; game: Game }>();
    private finished = new Map<string, { result: object; expires: NodeJS.Timeout }>();

    join(socket: WebSocket, userId: string, gameId: string, game?: Game) {
        this.leave(socket);
        if (!game) {
            // Reconnecting after the game ended: show the result.
            const done = this.finished.get(gameId);
            if (done) return send(socket, "spectate-game-over", done.result);
            return send(socket, "spectate-error", { gameId, message: "Game not found" });
        }
        const room = this.rooms.get(gameId) ?? new Map<WebSocket, string>();
        room.set(socket, userId);
        this.rooms.set(gameId, room);
        this.watching.set(socket, { gameId, game });
        send(socket, "spectate-state", { ...game.snapshot(), spectators: this.count(gameId) });
        this.announceCount(game);
    }

    leave(socket: WebSocket) {
        const current = this.watching.get(socket);
        if (!current) return;
        this.remove(socket);
        send(socket, "spectate-left", { gameId: current.gameId });
    }

    remove(socket: WebSocket) {
        const current = this.watching.get(socket);
        if (!current) return;
        this.watching.delete(socket);
        const room = this.rooms.get(current.gameId);
        room?.delete(socket);
        if (room?.size === 0) this.rooms.delete(current.gameId);
        this.announceCount(current.game);
    }

    /** Unique users, so two tabs from one person count once. */
    count(gameId: string) {
        return new Set(this.rooms.get(gameId)?.values()).size;
    }

    move(game: Game, move: { from: string; to: string; promotion?: string; san: string }) {
        const room = this.rooms.get(game.gameId);
        if (!room) return;
        const { fen, check, turn, whiteTime, blackTime } = game.snapshot();
        // The clock has not been restarted for the next side yet, so these are exact.
        const payload = { gameId: game.gameId, ...move, fen, check, turn, whiteTime, blackTime };
        for (const socket of room.keys()) send(socket, "spectate-move", payload);
    }

    gameOver(game: Game, winner: Winner, reason: string) {
        if (!game.isPublic) return;
        const result = { ...game.snapshot(), winner, reason, pgn: game.pgn() };
        const expires = setTimeout(() => this.finished.delete(game.gameId), KEEP_FINISHED_MS);
        expires.unref();
        this.finished.set(game.gameId, { result, expires });
        if (this.finished.size > MAX_FINISHED) {
            const [oldest, entry] = this.finished.entries().next().value!;
            clearTimeout(entry.expires);
            this.finished.delete(oldest);
        }
        for (const socket of this.rooms.get(game.gameId)?.keys() ?? []) {
            send(socket, "spectate-game-over", result);
            this.watching.delete(socket);
        }
        this.rooms.delete(game.gameId);
    }

    private announceCount(game: Game) {
        if (game.isOver()) return;
        const payload = { gameId: game.gameId, count: this.count(game.gameId) };
        for (const socket of this.rooms.get(game.gameId)?.keys() ?? []) {
            send(socket, "spectator-count", payload);
        }
        game.broadcast("spectator-count", payload);
    }

    onModuleDestroy() {
        for (const { expires } of this.finished.values()) clearTimeout(expires);
    }
}
