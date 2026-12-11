"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameManager = void 0;
const Game_1 = require("./Game");
class GameManager {
    constructor() {
        this.games = [];
        this.pendingUser = null;
        this.users = [];
    }
    addUser(socket) {
        this.users.push(socket);
        this.addHandler(socket);
    }
    removeUser(socket) {
        this.users = this.users.filter(user => user !== socket);
        if (this.pendingUser === socket) {
            this.pendingUser = null;
        }
    }
    addHandler(socket) {
        socket.on("message", (data) => {
            const message = JSON.parse(data.toString());
            if (message.type === "INIT-GAME") {
                if (this.pendingUser) {
                    const game = new Game_1.Game(this.pendingUser, socket);
                    this.games.push(game);
                    this.pendingUser = null;
                    console.log("Game created");
                }
                else {
                    this.pendingUser = socket;
                    console.log("Waiting for another player");
                }
            }
            if (message.type === "MOVE") {
                const game = this.games.find(game => game.player1 === socket || game.player2 === socket);
                if (game) {
                    game.MakeMove(socket, message.Move);
                }
            }
        });
        socket.on("close", () => {
            this.removeUser(socket);
        });
    }
}
exports.GameManager = GameManager;
