import WebSocket from "ws";
import { Game } from "./Game";
import { INIT_GAME, MOVE, RESIGN } from "./messages";

export class GameManager {
    private games: Game[] = [];
    private pendingUser: WebSocket | null = null;

    addUser(socket: WebSocket) {
        socket.on("error", (err) => console.log("socket error", err));
        socket.on("message", (data) => this.handleMessage(socket, data.toString()));
    }

    removeUser(socket: WebSocket) {
        if (this.pendingUser === socket) this.pendingUser = null;
        this.forfeit(socket);
    }

    private handleMessage(socket: WebSocket, raw: string) {
        let message: any;
        try {
            message = JSON.parse(raw);
        } catch {
            return;
        }

        if (message?.type === INIT_GAME) this.join(socket);
        if (message?.type === MOVE) this.move(socket, message.payload);
        if (message?.type === RESIGN) this.forfeit(socket);
    }

    private join(socket: WebSocket) {
        if (this.findGame(socket)) return;
        if (this.pendingUser && this.pendingUser !== socket) {
            this.games.push(new Game(this.pendingUser, socket));
            this.pendingUser = null;
        } else {
            this.pendingUser = socket;
        }
    }

    private move(socket: WebSocket, move: any) {
        const game = this.findGame(socket);
        if (!game || !move?.from || !move?.to) return;
        game.makeMove(socket, move);
        if (game.isOver()) this.remove(game);
    }

    private forfeit(socket: WebSocket) {
        const game = this.findGame(socket);
        if (!game) return;
        game.forfeit(socket);
        this.remove(game);
    }

    private findGame(socket: WebSocket) {
        return this.games.find((g) => g.has(socket));
    }

    private remove(game: Game) {
        this.games = this.games.filter((g) => g !== game);
    }
}