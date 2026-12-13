import WebSocket from "ws";
import { Chess } from "chess.js";
import { GameRecorder } from "./GameRecorder";
import { GAME_OVER, INIT_GAME, MOVE } from "./messages";

const send = (socket: WebSocket, type: string, payload: object) =>
    socket.send(JSON.stringify({ type, payload }));

export class Game {
    private board = new Chess();
    private recorder = new GameRecorder();

    constructor(public player1: WebSocket, public player2: WebSocket) {
        send(player1, INIT_GAME, { color: "white" });
        send(player2, INIT_GAME, { color: "black" });
    }

    has(socket: WebSocket) {
        return this.player1 === socket || this.player2 === socket;
    }

    isOver() {
        return this.board.isGameOver();
    }

    makeMove(socket: WebSocket, move: { from: string; to: string; promotion?: string }) {
        const current = this.board.turn() === "w" ? this.player1 : this.player2;
        if (socket !== current) return;
        try {
            this.board.move(move);
        } catch {
            return;
        }

        const history = this.board.history();
        this.recorder.move(history.length, history[history.length - 1]);
        this.broadcast(MOVE, move);

        if (this.isOver()) {
            const loser = this.board.turn() === "w" ? "white" : "black";
            const winner = loser === "white" ? "black" : "white";
            this.end(this.board.isCheckmate() ? winner : "draw");
        }
    }

    // Used for resignation and disconnection
    forfeit(socket: WebSocket) {
        this.end(socket === this.player1 ? "black" : "white");
    }

    private end(winner: string) {
        this.broadcast(GAME_OVER, { winner });
        this.recorder.result(winner);
    }

    private broadcast(type: string, payload: object) {
        send(this.player1, type, payload);
        send(this.player2, type, payload);
    }
}