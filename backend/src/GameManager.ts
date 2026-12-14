import WebSocket from "ws";
import { Game } from "./Game";
import { INIT_GAME, MOVE, RESIGN } from "./messages";

export class GameManager {
    private games: Game[] = [];
    private pendingUser: WebSocket | null = null;
    private playerIds = new Map<WebSocket, string>();
    private leaveTimers = new Map<WebSocket, ReturnType<typeof setTimeout>>();

   addUser(socket: WebSocket, playerId: string) {
    this.playerIds.set(socket, playerId);
        socket.on("error", (err) => console.log("socket error", err));
        socket.on("message", (data) => this.handleMessage(socket, data.toString()));
    }

   removeUser(socket: WebSocket) {
    if (this.pendingUser === socket) this.pendingUser = null;
    if (!this.findGame(socket)) {
        this.playerIds.delete(socket);
        return;
    }
    this.leaveTimers.set(socket, setTimeout(() => this.forfeit(socket), 30000));
}

private rejoin(socket: WebSocket) {
    console.log("rejoin from", this.playerIds.get(socket), "games:", this.games.length);
    const id = this.playerIds.get(socket);
    if (!id) return;
    for (const game of this.games) {
        const old = [game.player1, game.player2].find(
            (p) => p !== socket && this.playerIds.get(p) === id
        );
        if (!old || game.isOver()) continue;
        clearTimeout(this.leaveTimers.get(old));
        this.leaveTimers.delete(old);
        this.playerIds.delete(old);
        game.reconnect(old, socket);
        return;
    }
}

    private handleMessage(socket: WebSocket, raw: string) {
        let message: any;
        console.log("got:", message?.type);
        if (message?.type === "rejoin") this.rejoin(socket);
        console.log("got:", message?.type);
        try {
            message = JSON.parse(raw);
        } catch {
            return;
        }


        if (message?.type === INIT_GAME) this.join(socket);
        if (message?.type === MOVE) this.move(socket, message.payload);
        if (message?.type === RESIGN) this.forfeit(socket);
        if (message?.type === "rejoin") this.rejoin(socket); 
    }

    private join(socket: WebSocket) {
        if (this.findGame(socket)) return;
        if (this.pendingUser && this.pendingUser !== socket) {
            this.games.push(new Game(this.pendingUser, socket));
            this.pendingUser = null;
            const old = this.findGame(socket);
            if (old?.isOver()) this.remove(old);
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
        const old = this.findGame(socket);
        if (old?.isOver()) this.remove(old);
    }

    private findGame(socket: WebSocket) {
        return this.games.find((g) => g.has(socket));
    }

    private remove(game: Game) {
        this.games = this.games.filter((g) => g !== game);
    }
}