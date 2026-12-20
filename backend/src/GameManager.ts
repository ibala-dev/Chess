import WebSocket from "ws";
import { Game } from "./Game.js";
import { INIT_GAME, MOVE, RESIGN } from "./messages.js";
export class GameManager {
    private games: Game[] = [];
    private pendingUser: WebSocket | null = null;
    private playerIds = new Map<WebSocket, string>();
    private leaveTimers = new Map<WebSocket, ReturnType<typeof setTimeout>>();
    private rooms = new Map<string, WebSocket>();   
    private names = new Map<WebSocket, string>();

    addUser(socket: WebSocket, playerId: string, name: string) {
    this.playerIds.set(socket, playerId);
    this.names.set(socket, name);
    console.log("player connected:", name);
    socket.on("error", (err) => console.log("socket error", err));
    socket.on("message", (data) => this.handleMessage(socket, data.toString()));
}

   removeUser(socket: WebSocket) {
    if (this.pendingUser === socket) this.pendingUser = null;
    if (!this.findGame(socket)) {
        this.playerIds.delete(socket);
        this.names.delete(socket);
        return;
    }
    this.leaveTimers.set(socket, setTimeout(() => this.forfeit(socket, "abandoned"), 30000));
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
        this.names.delete(old);
        game.reconnect(old, socket);
        return;
    }
}
        private createRoom(socket: WebSocket) {
            const old = this.findGame(socket);
            if (old && !old.isOver()) return;
            const roomId  = Math.random().toString(36).slice(2)
            this.rooms.set(roomId, socket);
            console.log("room created:", roomId);
            socket.send(JSON.stringify({ type: "room-created", payload: { roomId } }));
}
        private handleMessage(socket: WebSocket, raw: string) {
    let message: any;
    try {
        message = JSON.parse(raw);
    } catch {
        return;
    }
    console.log("got:", message?.type);

    if (message?.type === INIT_GAME) this.join(socket);
    if (message?.type === "create-room") this.createRoom(socket);
    if (message?.type === MOVE) this.move(socket, message.payload);
    if (message?.type === RESIGN) this.forfeit(socket);
    if (message?.type === "rejoin") this.rejoin(socket);
    if (message?.type === "join-room") this.joinRoom(socket, message.payload?.roomId);
}
    private join(socket: WebSocket) {
        if (this.findGame(socket)) return;
        if (this.pendingUser && this.pendingUser !== socket) {
            this.games.push(new Game(
                this.pendingUser,
                socket,
                this.names.get(this.pendingUser) ?? "Player",
                this.names.get(socket) ?? "Player"
            ));
            this.pendingUser = null;
            const old = this.findGame(socket);
            if (old?.isOver()) this.remove(old);
        } else {
            this.pendingUser = socket;
        }
    }

    private joinRoom(socket: WebSocket, roomId: string) {
    const host = this.rooms.get(roomId);
    if (!host || this.findGame(socket)) return;
    if (this.playerIds.get(host) === this.playerIds.get(socket)) return; 

    this.rooms.delete(roomId);
    if (this.findGame(host)) return; 
    if (this.pendingUser === host || this.pendingUser === socket) this.pendingUser = null;
    this.games.push(new Game(
        host,
        socket,
        this.names.get(host) ?? "Player",
        this.names.get(socket) ?? "Player"
    ));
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
        const old = this.findGame(socket);
        if (old?.isOver()) this.remove(old);
    }

    private findGame(socket: WebSocket) {
        return this.games.find((g) => g.has(socket));
    }

    private remove(game: Game) {
        this.rooms.forEach((host, id) => {
            if (host === game.player1 || host === game.player2) this.rooms.delete(id);
        });
        this.games = this.games.filter((g) => g !== game);
    }
}
