"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameManager = void 0;
const Game_1 = require("./Game");
const messages_1 = require("./messages");
class GameManager {
    constructor() {
        this.games = [];
        this.pendingUser = null;
        this.playerIds = new Map();
        this.leaveTimers = new Map();
        this.rooms = new Map();
    }
    addUser(socket, playerId) {
        this.playerIds.set(socket, playerId);
        socket.on("error", (err) => console.log("socket error", err));
        socket.on("message", (data) => this.handleMessage(socket, data.toString()));
    }
    removeUser(socket) {
        if (this.pendingUser === socket)
            this.pendingUser = null;
        if (!this.findGame(socket)) {
            this.playerIds.delete(socket);
            return;
        }
        this.leaveTimers.set(socket, setTimeout(() => this.forfeit(socket), 30000));
    }
    rejoin(socket) {
        console.log("rejoin from", this.playerIds.get(socket), "games:", this.games.length);
        const id = this.playerIds.get(socket);
        if (!id)
            return;
        for (const game of this.games) {
            const old = [game.player1, game.player2].find((p) => p !== socket && this.playerIds.get(p) === id);
            if (!old || game.isOver())
                continue;
            clearTimeout(this.leaveTimers.get(old));
            this.leaveTimers.delete(old);
            this.playerIds.delete(old);
            game.reconnect(old, socket);
            return;
        }
    }
    createRoom(socket) {
        const old = this.findGame(socket);
        if (old && !old.isOver())
            return;
        const roomId = Math.random().toString(36).slice(2);
        this.rooms.set(roomId, socket);
        console.log("room created:", roomId);
        socket.send(JSON.stringify({ type: "room-created", payload: { roomId } }));
    }
    handleMessage(socket, raw) {
        var _a;
        let message;
        try {
            message = JSON.parse(raw);
        }
        catch (_b) {
            return;
        }
        console.log("got:", message === null || message === void 0 ? void 0 : message.type);
        if ((message === null || message === void 0 ? void 0 : message.type) === messages_1.INIT_GAME)
            this.join(socket);
        if ((message === null || message === void 0 ? void 0 : message.type) === "create-room")
            this.createRoom(socket);
        if ((message === null || message === void 0 ? void 0 : message.type) === messages_1.MOVE)
            this.move(socket, message.payload);
        if ((message === null || message === void 0 ? void 0 : message.type) === messages_1.RESIGN)
            this.forfeit(socket);
        if ((message === null || message === void 0 ? void 0 : message.type) === "rejoin")
            this.rejoin(socket);
        if ((message === null || message === void 0 ? void 0 : message.type) === "join-room")
            this.joinRoom(socket, (_a = message.payload) === null || _a === void 0 ? void 0 : _a.roomId);
    }
    join(socket) {
        if (this.findGame(socket))
            return;
        if (this.pendingUser && this.pendingUser !== socket) {
            this.games.push(new Game_1.Game(this.pendingUser, socket));
            this.pendingUser = null;
            const old = this.findGame(socket);
            if (old === null || old === void 0 ? void 0 : old.isOver())
                this.remove(old);
        }
        else {
            this.pendingUser = socket;
        }
    }
    joinRoom(socket, roomId) {
        const host = this.rooms.get(roomId);
        if (!host || this.findGame(socket))
            return;
        if (this.playerIds.get(host) === this.playerIds.get(socket))
            return;
        this.rooms.delete(roomId);
        if (this.findGame(host))
            return;
        if (this.pendingUser === host || this.pendingUser === socket)
            this.pendingUser = null;
        this.games.push(new Game_1.Game(host, socket));
    }
    move(socket, move) {
        const game = this.findGame(socket);
        if (!game || !(move === null || move === void 0 ? void 0 : move.from) || !(move === null || move === void 0 ? void 0 : move.to))
            return;
        game.makeMove(socket, move);
        if (game.isOver())
            this.remove(game);
    }
    forfeit(socket) {
        const game = this.findGame(socket);
        if (!game)
            return;
        game.forfeit(socket);
        this.remove(game);
        const old = this.findGame(socket);
        if (old === null || old === void 0 ? void 0 : old.isOver())
            this.remove(old);
    }
    findGame(socket) {
        return this.games.find((g) => g.has(socket));
    }
    remove(game) {
        this.rooms.forEach((host, id) => {
            if (host === game.player1 || host === game.player2)
                this.rooms.delete(id);
        });
        this.games = this.games.filter((g) => g !== game);
    }
}
exports.GameManager = GameManager;
