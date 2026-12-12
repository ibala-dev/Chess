import WebSocket from "ws";
import { Chess } from "chess.js";

export class Game {
    public player1: WebSocket;
    public player2: WebSocket;
    private board: Chess;
    constructor(player1: WebSocket, player2: WebSocket) {
        this.player1 = player1;
        this.player2 = player2;
        this.board = new Chess();
        this.player1.send(JSON.stringify({ type: "init-game", payload: { color: "white" } }));
        this.player2.send(JSON.stringify({ type: "init_game", payload: { color: "black" } }));
    }
MakeMove(socket: WebSocket, move: { from: string; to: string }) {
    const current = this.board.turn() === "w" ? this.player1 : this.player2;
    if (socket !== current) return;

    try {
        this.board.move(move);
    } catch (e) {
        console.log("invalid move", move);
        return;
    }

    // send to BOTH players
    const update = JSON.stringify({ type: "move", payload: move });
    this.player1.send(update);
    this.player2.send(update);

        if (this.board.isGameOver()) {
            const gameOver = JSON.stringify({
                type: "game_over",
                payload: { winner: this.board.turn() === "w" ? "black" : "white" }
            });
            this.player1.send(gameOver);
            this.player2.send(gameOver);
            return;
        }
        const opponent = socket === this.player1 ? this.player2 : this.player1;
        console.log("sending move to opponent");
        opponent.send(JSON.stringify({ type: "move", payload: move }));
    }
}