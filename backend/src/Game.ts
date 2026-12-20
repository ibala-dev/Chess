import WebSocket from "ws";
import { Chess } from "chess.js";
import { GameRecorder } from "./GameRecorder.js";
import { GAME_OVER, INIT_GAME, MOVE } from "./messages.js";
const send = (socket: WebSocket, type: string, payload: object) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type, payload }));
};

export class Game {
    private board = new Chess();
    private recorder = new GameRecorder();
    private whiteTime: number;
    private blackTime: number;
    private turnStartedAt = Date.now();
    private timer?: ReturnType<typeof setTimeout>;
    private finished = false;

    constructor(
        public player1: WebSocket,
        public player2: WebSocket,
        private whiteName: string,
        private blackName: string,
        minutes = 10
    ) {
        this.whiteTime = this.blackTime = minutes * 60 * 1000;
        send(player1, INIT_GAME, {
            color: "white",
            whiteTime: this.whiteTime,
            blackTime: this.blackTime,
            whiteName: this.whiteName,
            blackName: this.blackName,
        });
        send(player2, INIT_GAME, {
            color: "black",
            whiteTime: this.whiteTime,
            blackTime: this.blackTime,
            whiteName: this.whiteName,
            blackName: this.blackName,
        });
        this.startTimer();
    }

    has(socket: WebSocket) {
        return this.player1 === socket || this.player2 === socket;
    }

    isOver() {
        return this.finished || this.board.isGameOver();
    }

    makeMove(socket: WebSocket, move: { from: string; to: string; promotion?: string }) {
        if (this.isOver()) return;
        const current = this.board.turn() === "w" ? this.player1 : this.player2;
        if (socket !== current) return;
        try {
            this.board.move(move);
        } catch {
            return;
        }
        const now = Date.now();
        const spent = now - this.turnStartedAt;
        this.startTimer();
        if (socket === this.player1) {
            this.whiteTime -= spent;
        } else {
            this.blackTime -= spent;
        }

        this.turnStartedAt = now;
        console.log("white:", this.whiteTime, "black:", this.blackTime);

        const history = this.board.history();
        this.recorder.move(history.length, history[history.length - 1]);
        this.broadcast(MOVE, {
            ...move,
            check: this.board.inCheck(),
            whiteTime: this.whiteTime,
            blackTime: this.blackTime,
        });

        if (this.isOver()) {
            const loser = this.board.turn() === "w" ? "white" : "black";
            const winner = loser === "white" ? "black" : "white";
            if (this.board.isCheckmate()) this.end(winner, "checkmate");
            else this.end("draw", "draw");
        }
    }

    private startTimer() {
        clearTimeout(this.timer);
        const whiteTurn = this.board.turn() === "w";
        this.timer = setTimeout(
            () => this.end(whiteTurn ? "black" : "white", "timeout"),
            whiteTurn ? this.whiteTime : this.blackTime
        );
    }

    reconnect(oldSocket: WebSocket, newSocket: WebSocket) {
        const isWhite = this.player1 === oldSocket;
        if (isWhite) this.player1 = newSocket;
        else this.player2 = newSocket;

        const spent = Date.now() - this.turnStartedAt;
        const whiteTurn = this.board.turn() === "w";
        send(newSocket, "reconnect", {
            color: isWhite ? "white" : "black",
            moves: this.board.history(),
            whiteTime: this.whiteTime - (whiteTurn ? spent : 0),
            blackTime: this.blackTime - (whiteTurn ? 0 : spent),
            whiteName: this.whiteName,
            blackName: this.blackName,
        });
    }

    forfeit(socket: WebSocket, reason = "resignation") {
        this.end(socket === this.player1 ? "black" : "white", reason);
    }

    private end(winner: string, reason: string) {
        this.finished = true;
        clearTimeout(this.timer);
        this.broadcast(GAME_OVER, { winner, reason });
        this.recorder.result(winner);
    }

    private broadcast(type: string, payload: object) {
        send(this.player1, type, payload);
        send(this.player2, type, payload);
    }
}
