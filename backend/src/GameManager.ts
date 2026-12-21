import WebSocket from "ws";
import { Game } from "./Game.js";
import { MOVE, RESIGN } from "./messages.js";
import {
    MatchmakingService,
    type MatchFound
} from "./services/MatchmakingService.js";

const RATE_ROOM_GAMES = false;

const ABANDON_MS = 30_000;

const send = (socket: WebSocket, type: string, payload: object = {}) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type, payload }));
};

export class GameManager {
    private games: Game[] = [];
    private playerIds = new Map<WebSocket, string>();
    private names = new Map<WebSocket, string>();
    private userSockets = new Map<string, WebSocket>(); 
    private leaveTimers = new Map<WebSocket, ReturnType<typeof setTimeout>>();
    private rooms = new Map<string, WebSocket>();
    private roomMinutes = new Map<string, number>();
    private matchmaking: MatchmakingService;

    constructor() {
        this.matchmaking = new MatchmakingService((match) => this.onMatch(match));
        this.matchmaking.start();
    }

    addUser(socket: WebSocket, playerId: string, name: string) {
        this.playerIds.set(socket, playerId);
        this.names.set(socket, name);
        this.userSockets.set(playerId, socket);
        socket.on("error", (err) => console.log("socket error", err));
        socket.on("message", (data) => this.handleMessage(socket, data.toString()));
    }

    removeUser(socket: WebSocket) {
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

    private handleMessage(socket: WebSocket, raw: string) {
        let message: any;
        try {
            message = JSON.parse(raw);
        } catch {
            return;
        }
        console.log("message:", message?.type);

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
        }
    }

    private cleanMinutes(value: unknown): number {
        return value === 15 || value === 30 ? value : 10;
    }

    private findMatch(socket: WebSocket, minutes: number) {
        const userId = this.playerIds.get(socket);
        console.log("find-match received", userId, minutes);
        if (!userId) return;
        if (this.findGame(socket) || this.userInGame(userId)) {
            console.log("find-match refused: already in a game", userId);
            return send(socket, "error", { message: "Already in a game" });
        }

        this.matchmaking
            .join(userId, minutes)
            .then(() => {
                console.log("queued", userId, minutes);
                if (socket.readyState !== WebSocket.OPEN) {
                    this.matchmaking.leave(userId);
                    return;
                }
                send(socket, "queued", { minutes });
            })
            .catch((err: Error) => {
                console.error("find-match failed", err);
                send(socket, "error", { message: err.message });
            });
    }

    private cancelMatch(socket: WebSocket) {
        const userId = this.playerIds.get(socket);
        if (!userId) return;
        this.matchmaking.leave(userId);
        send(socket, "queue-cancelled");
    }

    /** Called by MatchmakingService when two players are paired. */
    private onMatch(match: MatchFound) {
        console.log("match found", match);
        const white = this.userSockets.get(match.whitePlayerId);
        const black = this.userSockets.get(match.blackPlayerId);

        const whiteOk = this.canPlay(white);
        const blackOk = this.canPlay(black);
        console.log("canPlay", { whiteOk, blackOk });

        if (!whiteOk || !blackOk) {
            if (whiteOk) this.requeue(match.whitePlayerId, match.minutes);
            if (blackOk) this.requeue(match.blackPlayerId, match.minutes);
            return;
        }

        this.startGame(white!, black!, match.minutes, true, match.gameId);
    }

    private canPlay(socket?: WebSocket): boolean {
        return !!socket && socket.readyState === WebSocket.OPEN && !this.findGame(socket);
    }

    private requeue(userId: string, minutes: number) {
        this.matchmaking.join(userId, minutes).catch((err: Error) => {
            console.error("requeue failed", err);
            const socket = this.userSockets.get(userId);
            if (socket) send(socket, "error", { message: err.message });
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
        gameId?: string 
    ) {
        const whiteId = this.playerIds.get(white);
        const blackId = this.playerIds.get(black);

        for (const id of [whiteId, blackId]) if (id) this.matchmaking.leave(id);
        this.removeRoomsOf(white);
        this.removeRoomsOf(black);

        this.games = this.games.filter((g) => !g.isOver());

        this.games.push(
            new Game(
                white,
                black,
                this.names.get(white) ?? "Player",
                this.names.get(black) ?? "Player",
                minutes,
                rated ? whiteId : undefined,
                rated ? blackId : undefined,
                gameId
            )
        );
    }

    private move(socket: WebSocket, move: any) {
        const game = this.findGame(socket);
        if (!game || !move?.from || !move?.to) return;
        game.makeMove(socket, move);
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
        this.removeRoomsOf(game.player1);
        this.removeRoomsOf(game.player2);
        this.games = this.games.filter((g) => g !== game);
    }
}