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
        this.player2.send(JSON.stringify({ type: "init-game", payload: { color: "black" } }));
    }
     isOver() {
        return this.board.isGameOver();
    }
MakeMove(socket: WebSocket, move: { from: string; to: string; promotion?: string }) {
        const current = this.board.turn() === "w" ? this.player1 : this.player2;
        if (socket !== current) return;

        try {
            this.board.move(move);
        } catch (e) {
            console.log("invalid move", move);
            return;
        }

        this.broadcast({ type: "move", payload: move });

        if (this.board.isGameOver()) {
            const winner = this.board.isCheckmate()
                ? (this.board.turn() === "w" ? "black" : "white")
                : "draw";
            this.broadcast({ type: "game-over", payload: { winner } });
        }
    }

    private broadcast(message: object) {
        const data = JSON.stringify(message);
        this.player1.send(data);
        this.player2.send(data);
    }
}