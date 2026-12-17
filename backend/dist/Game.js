import { Chess } from "chess.js";
import { GameRecorder } from "./GameRecorder.js";
import { GAME_OVER, INIT_GAME, MOVE } from "./messages.js";
const TOTAL_TIME = 10 * 60 * 1000;
const send = (socket, type, payload) => socket.send(JSON.stringify({ type, payload }));
export class Game {
    constructor(player1, player2) {
        this.player1 = player1;
        this.player2 = player2;
        this.board = new Chess();
        this.recorder = new GameRecorder();
        this.whiteTime = TOTAL_TIME;
        this.blackTime = TOTAL_TIME;
        this.turnStartedAt = Date.now();
        this.finished = false;
        send(player1, INIT_GAME, { color: "white", whiteTime: this.whiteTime, blackTime: this.blackTime });
        send(player2, INIT_GAME, { color: "black", whiteTime: this.whiteTime, blackTime: this.blackTime });
        this.startTimer();
    }
    has(socket) {
        return this.player1 === socket || this.player2 === socket;
    }
    isOver() {
        return this.finished || this.board.isGameOver();
    }
    makeMove(socket, move) {
        if (this.isOver())
            return;
        const current = this.board.turn() === "w" ? this.player1 : this.player2;
        if (socket !== current)
            return;
        try {
            this.board.move(move);
        }
        catch (_a) {
            return;
        }
        const now = Date.now();
        const spent = now - this.turnStartedAt;
        if (socket === this.player1) {
            this.whiteTime -= spent;
        }
        else {
            this.blackTime -= spent;
        }
        this.turnStartedAt = now;
        console.log("white:", this.whiteTime, "black:", this.blackTime);
        const history = this.board.history();
        this.recorder.move(history.length, history[history.length - 1]);
        this.broadcast(MOVE, Object.assign(Object.assign({}, move), { check: this.board.inCheck(), whiteTime: this.whiteTime, blackTime: this.blackTime }));
        if (this.isOver()) {
            const loser = this.board.turn() === "w" ? "white" : "black";
            const winner = loser === "white" ? "black" : "white";
            this.end(this.board.isCheckmate() ? winner : "draw");
        }
    }
    startTimer() {
        clearTimeout(this.timer);
        const whiteTurn = this.board.turn() === "w";
        this.timer = setTimeout(() => this.end(whiteTurn ? "black" : "white"), whiteTurn ? this.whiteTime : this.blackTime);
    }
    reconnect(oldSocket, newSocket) {
        const isWhite = this.player1 === oldSocket;
        if (isWhite)
            this.player1 = newSocket;
        else
            this.player2 = newSocket;
        const spent = Date.now() - this.turnStartedAt;
        const whiteTurn = this.board.turn() === "w";
        send(newSocket, "reconnect", {
            color: isWhite ? "white" : "black",
            moves: this.board.history(),
            whiteTime: this.whiteTime - (whiteTurn ? spent : 0),
            blackTime: this.blackTime - (whiteTurn ? 0 : spent),
        });
    }
    forfeit(socket) {
        this.end(socket === this.player1 ? "black" : "white");
    }
    end(winner) {
        this.finished = true;
        clearTimeout(this.timer);
        this.broadcast(GAME_OVER, { winner });
        this.recorder.result(winner);
    }
    broadcast(type, payload) {
        send(this.player1, type, payload);
        send(this.player2, type, payload);
    }
}
