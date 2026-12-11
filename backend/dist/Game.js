"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Game = void 0;
const chess_js_1 = require("chess.js");
class Game {
    constructor(player1, player2) {
        this.player1 = player1;
        this.player2 = player2;
        this.board = new chess_js_1.Chess();
        this.player1.send(JSON.stringify({ type: "init_game", payload: { color: "white" } }));
        this.player2.send(JSON.stringify({ type: "init_game", payload: { color: "black" } }));
    }
    MakeMove(socket, move) {
        console.log("MakeMove called:", move);
        // Turn check (before the move is made)
        if (this.board.history().length % 2 === 0 && socket !== this.player1)
            return;
        if (this.board.history().length % 2 === 1 && socket !== this.player2)
            return;
        try {
            const result = this.board.move(move);
            if (!result)
                return;
        }
        catch (e) {
            console.log("invalid move", e);
            return;
        }
        if (this.board.isGameOver()) {
            const gameOver = JSON.stringify({
                type: "game_over",
                payload: { winner: this.board.turn() === "w" ? "black" : "white" }
            });
            this.player1.send(gameOver);
            this.player2.send(gameOver);
            return;
        }
        // Send the move to the opponent
        const opponent = socket === this.player1 ? this.player2 : this.player1;
        console.log("sending move to opponent");
        opponent.send(JSON.stringify({ type: "move", payload: move }));
    }
}
exports.Game = Game;
