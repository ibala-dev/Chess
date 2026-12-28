import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import WebSocket from "ws";
import { PrismaService } from "../database/prisma.service.js";
import { MatchmakingService, type MatchFound } from "../matchmaking/matchmaking.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { RankingService } from "../ratings/ratings.service.js";
import { SpectatorsService } from "../spectators/spectators.service.js";
import { send } from "../websocket/send.js";
import { Game, type GameDeps, type Winner } from "./game.js";
import { MOVE, RESIGN } from "./messages.js";

const RATE_ROOM_GAMES = false;

const ABANDON_MS = 30_000;

@Injectable()
export class GameManager implements OnModuleInit, OnModuleDestroy {
    private games: Game[] = [];
    private playerIds = new Map<WebSocket, string>();
    private names = new Map<WebSocket, string>();
    private userSockets = new Map<string, WebSocket>(); 
    private leaveTimers = new Map<WebSocket, ReturnType<typeof setTimeout>>();
    private rooms = new Map<string, WebSocket>();
    private roomMinutes = new Map<string, number>();

    private readonly deps: GameDeps;

    constructor(
        private readonly matchmaking: MatchmakingService,
        private readonly spectators: SpectatorsService,
        private readonly notifications: NotificationsService,
        prisma: PrismaService,
        ranking: RankingService
    ) {
        this.deps = {
            prisma,
            ranking,
            onMove: (game, move) => this.spectators.move(game, move),
            onEnd: (game, winner, reason) => this.onGameEnd(game, winner, reason)
        };
    }

    onModuleInit() {
        this.matchmaking.start((match) => this.onMatch(match));
    }

    onModuleDestroy() {
        this.matchmaking.stop();
        for (const timer of this.leaveTimers.values()) clearTimeout(timer);
        for (const game of this.games) game.dispose();
    }

    /** Matchmade games only: private room games are never listed or watchable. */
    liveGames() {
        return this.games
            .filter((g) => g.isPublic && !g.isOver())
            .map((g) => ({
                gameId: g.gameId,
                whiteName: g.whiteName,
                blackName: g.blackName,
                minutes: g.minutes,
                moveCount: g.snapshot().moves.length,
                spectators: this.spectators.count(g.gameId)
            }));
    }

    addUser(socket: WebSocket, playerId: string, name: string) {
        this.playerIds.set(socket, playerId);
        this.names.set(socket, name);
        this.userSockets.set(playerId, socket);
    }

    removeUser(socket: WebSocket) {
        this.spectators.remove(socket);
        const userId = this.playerIds.get(socket);
        if (userId) {
            this.matchmaking.leave(userId);
            if (this.userSockets.get(userId) === socket) this.userSockets.delete(userId);
        }
        this.removeRoomsOf(socket);

        if (!this.findGame(socket)) {
            this.playerIds.delete(socket);
            this.names.delete(socket);
            return;
        }

        this.leaveTimers.set(
            socket,
            setTimeout(() => this.forfeit(socket, "abandoned"), ABANDON_MS)
        );
    }

    handleMessage(socket: WebSocket, raw: string) {
        let message: any;
        try {
            message = JSON.parse(raw);
        } catch {
            return;
        }
       

        switch (message?.type) {
            case "find-match":
                return this.findMatch(socket, this.cleanMinutes(message.payload?.minutes));
            case "cancel-match":
                return this.cancelMatch(socket);
            case "create-room":
                return this.createRoom(socket, this.cleanMinutes(message.payload?.minutes));
            case "join-room":
                return this.joinRoom(socket, message.payload?.roomId);
            case MOVE:
                return this.move(socket, message.payload);
            case RESIGN:
                return this.forfeit(socket);
            case "rejoin":
                return this.rejoin(socket);
            case "spectate-join":
                return this.spectate(socket, message.payload?.gameId);
            case "spectate-leave":
                return this.spectators.leave(socket);
        }
    }

    private cleanMinutes(value: unknown): number {
        return value === 15 || value === 30 ? value : 10;
    }

    private findMatch(socket: WebSocket, minutes: number) {
        const userId = this.playerIds.get(socket);
        if (!userId) return;
        if (this.findGame(socket) || this.userInGame(userId)) {
            return send(socket, "error", { message: "Already in a game" });
        }

        this.matchmaking
            .join(userId, minutes)
            .then(() => {
                if (socket.readyState !== WebSocket.OPEN) {
                    this.matchmaking.leave(userId);
                    return;
                }
                send(socket, "queued", { minutes });
            })
            .catch((err: Error) => {
                console.error("find-match failed", err);
                send(socket, "error", { message: this.publicError(err) });
            });
    }

    private cancelMatch(socket: WebSocket) {
        const userId = this.playerIds.get(socket);
        if (!userId) return;
        this.matchmaking.leave(userId);
        send(socket, "queue-cancelled");
    }

    private onMatch(match: MatchFound) {
        const white = this.userSockets.get(match.whitePlayerId);
        const black = this.userSockets.get(match.blackPlayerId);

        const whiteOk = this.canPlay(white);
        const blackOk = this.canPlay(black);;

        if (!whiteOk || !blackOk) {
            if (whiteOk) this.requeue(match.whitePlayerId, match.minutes);
            if (blackOk) this.requeue(match.blackPlayerId, match.minutes);
            return;
        }

        this.startGame(white!, black!, match.minutes, true, match.gameId, true);
    }

    private canPlay(socket?: WebSocket): boolean {
        return !!socket && socket.readyState === WebSocket.OPEN && !this.findGame(socket);
    }

    private requeue(userId: string, minutes: number) {
        this.matchmaking.join(userId, minutes).catch((err: Error) => {
            console.error("requeue failed", err);
            const socket = this.userSockets.get(userId);
            if (socket) send(socket, "error", { message: this.publicError(err) });
        });
    }

    private createRoom(socket: WebSocket, minutes: number) {
        if (this.findGame(socket)) return;
        const userId = this.playerIds.get(socket);
        if (userId) this.matchmaking.leave(userId);

        const roomId = Math.random().toString(36).slice(2);
        this.rooms.set(roomId, socket);
        this.roomMinutes.set(roomId, minutes);
        send(socket, "room-created", { roomId });
    }

    private joinRoom(socket: WebSocket, roomId: unknown) {
        if (typeof roomId !== "string") return;
        const host = this.rooms.get(roomId);
        if (!host || host === socket || this.findGame(socket)) return;
        if (this.playerIds.get(host) === this.playerIds.get(socket)) return; 
        if (!this.canPlay(host)) {
            this.deleteRoom(roomId);
            return;
        }

        const minutes = this.roomMinutes.get(roomId) ?? 10;
        this.deleteRoom(roomId);
        this.startGame(host, socket, minutes, RATE_ROOM_GAMES);
    }

    private deleteRoom(roomId: string) {
        this.rooms.delete(roomId);
        this.roomMinutes.delete(roomId);
    }

    private removeRoomsOf(socket: WebSocket) {
        for (const [id, host] of this.rooms) {
            if (host === socket) this.deleteRoom(id);
        }
    }

    private startGame(
        white: WebSocket,
        black: WebSocket,
        minutes: number,
        rated: boolean,
        gameId?: string,
        isPublic = false
    ) {
        const whiteId = this.playerIds.get(white);
        const blackId = this.playerIds.get(black);

        for (const id of [whiteId, blackId]) if (id) this.matchmaking.leave(id);
        this.removeRoomsOf(white);
        this.removeRoomsOf(black);

        this.games = this.games.filter((g) => !g.isOver());
        this.spectators.remove(white);
        this.spectators.remove(black);

        const game = new Game(
                this.deps,
                white,
                black,
                this.names.get(white) ?? "Player",
                this.names.get(black) ?? "Player",
                minutes,
                rated ? whiteId : undefined,
                rated ? blackId : undefined,
                gameId
        );
        game.userIds = [whiteId ?? "", blackId ?? ""];
        game.isPublic = isPublic;
        this.games.push(game);
    }

    private move(socket: WebSocket, move: any) {
        const game = this.findGame(socket);
        if (!game || typeof move?.from !== "string" || typeof move?.to !== "string") return;
        const promotion = typeof move.promotion === "string" ? move.promotion : undefined;
        // Forward only the fields the protocol defines.
        game.makeMove(socket, { from: move.from, to: move.to, promotion });
        if (game.isOver()) this.remove(game);
    }

    private forfeit(socket: WebSocket, reason = "resignation") {
        const game = this.findGame(socket);
        if (!game) return;
        game.forfeit(socket, reason);
        this.remove(game);
    }

    private rejoin(socket: WebSocket) {
        const id = this.playerIds.get(socket);
        if (!id) return;

        for (const game of this.games) {
            if (game.isOver()) continue;
            const old = [game.player1, game.player2].find(
                (p) => p !== socket && this.playerIds.get(p) === id
            );
            if (!old) continue;

            clearTimeout(this.leaveTimers.get(old));
            this.leaveTimers.delete(old);
            this.playerIds.delete(old);
            this.names.delete(old);
            game.reconnect(old, socket);
            return;
        }
    }

    private findGame(socket: WebSocket) {
        return this.games.find((g) => !g.isOver() && g.has(socket));
    }

    private userInGame(userId: string) {
        return this.games.some(
            (g) =>
                !g.isOver() &&
                [g.player1, g.player2].some((p) => this.playerIds.get(p) === userId)
        );
    }

    private remove(game: Game) {
        for (const socket of [game.player1, game.player2]) {
            this.removeRoomsOf(socket);
            // Release anything still held for a player who already disconnected.
            if (socket.readyState === WebSocket.OPEN) continue;
            clearTimeout(this.leaveTimers.get(socket));
            this.leaveTimers.delete(socket);
            this.playerIds.delete(socket);
            this.names.delete(socket);
        }
        this.games = this.games.filter((g) => g !== game);
    }

    /** Runs for every way a game can end, including a flag fall. */
    private onGameEnd(game: Game, winner: Winner, reason: string) {
        this.remove(game);
        this.spectators.gameOver(game, winner, reason);
        (["white", "black"] as const).forEach((color, i) => {
            const userId = game.userIds[i];
            if (!userId) return;
            void this.notifications.notify(userId, "match-result", {
                gameId: game.gameId,
                color,
                winner,
                reason,
                minutes: game.minutes,
                opponentName: color === "white" ? game.blackName : game.whiteName
            });
        });
    }

    private spectate(socket: WebSocket, gameId: unknown) {
        const userId = this.playerIds.get(socket);
        if (!userId || typeof gameId !== "string") return;
        if (this.findGame(socket) || this.userInGame(userId)) {
            return send(socket, "spectate-error", { gameId, message: "Finish your own game first" });
        }
        const game = this.games.find((g) => g.gameId === gameId && g.isPublic && !g.isOver());
        this.spectators.join(socket, userId, gameId, game);
    }

    private publicError(err: Error) {
        return ["Invalid time control", "Already in queue"].includes(err.message)
            ? err.message
            : "Server error";
    }
}
