    import WebSocket from "ws";
    import { randomUUID } from "node:crypto";
    import { Chess } from "chess.js";
    import { GameRecorder } from "./GameRecorder.js";
    import { GAME_OVER, INIT_GAME, MOVE } from "./messages.js";
    import { rankingService } from "./services/RankingServices.js";

    const RATING_UPDATE = "rating_update";

    const RANKED_MINUTES = new Set([10, 15, 30]);
    const MIN_PLIES_TO_RATE = 4; 
    type Winner = "white" | "black" | "draw";

    const send = (socket: WebSocket, type: string, payload: object) => {
        if (socket.readyState !== WebSocket.OPEN) return;
        socket.send(JSON.stringify({ type, payload }));
    };

    export class Game {
        private board = new Chess();
        private readonly recorder: GameRecorder;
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
            private minutes = 10,
            private whitePlayerId?: string,
            private blackPlayerId?: string,
            public readonly gameId: string = randomUUID()
        ) {
    t
            this.recorder = new GameRecorder(this.gameId);

            this.whiteTime = this.blackTime = minutes * 60 * 1000;
            const base = {
                whiteTime: this.whiteTime,
                blackTime: this.blackTime,
                whiteName: this.whiteName,
                blackName: this.blackName,
                gameId: this.gameId
            };
            send(player1, INIT_GAME, { color: "white", ...base });
            send(player2, INIT_GAME, { color: "black", ...base });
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

            const isWhite = socket === this.player1;
            const now = Date.now();
            const spent = now - this.turnStartedAt;

    yet
            if (spent >= (isWhite ? this.whiteTime : this.blackTime)) {
                this.end(isWhite ? "black" : "white", "timeout");
                return;
            }

            try {
                this.board.move(move);
            } catch {
                return;
            }

            if (isWhite) this.whiteTime -= spent;
            else this.blackTime -= spent;
            this.turnStartedAt = now;
            this.startTimer();

            const history = this.board.history();
            this.recorder.move(history.length, history[history.length - 1]);
            this.broadcast(MOVE, {
                ...move,
                check: this.board.inCheck(),
                whiteTime: this.whiteTime,
                blackTime: this.blackTime
            });

            if (this.board.isGameOver()) {
                if (this.board.isCheckmate()) {
                    this.end(this.board.turn() === "w" ? "black" : "white", "checkmate");
                } else {
                    this.end("draw", this.drawReason());
                }
            }
        }

        private drawReason() {
            if (this.board.isStalemate()) return "stalemate";
            if (this.board.isThreefoldRepetition()) return "repetition";
            if (this.board.isInsufficientMaterial()) return "insufficient material";
            if (this.board.isDrawByFiftyMoves()) return "fifty-move rule";
            return "draw";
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
                gameId: this.gameId
            });
        }

        forfeit(socket: WebSocket, reason = "resignation") {
            this.end(socket === this.player1 ? "black" : "white", reason);
        }

        private end(winner: Winner, reason: string) {
            if (this.finished) return;
            this.finished = true;
            clearTimeout(this.timer);
            this.broadcast(GAME_OVER, { winner, reason });
            this.recorder.result(winner, this.board.pgn());
            void this.saveRatings(winner);
        }

        private async saveRatings(winner: Winner) {
            const { whitePlayerId, blackPlayerId } = this;
            if (!whitePlayerId || !blackPlayerId || whitePlayerId === blackPlayerId) return;
            if (!RANKED_MINUTES.has(this.minutes)) return;
            if (this.board.history().length < MIN_PLIES_TO_RATE) return;

            const result: "WHITE_WIN" | "BLACK_WIN" | "DRAW" =
                winner === "white" ? "WHITE_WIN" : winner === "black" ? "BLACK_WIN" : "DRAW";

            for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                    const outcome = await rankingService.completeGame({
                        gameId: this.gameId,
                        whitePlayerId,
                        blackPlayerId,
                        minutes: this.minutes,
                        result
                    });
                    if (outcome.status === "updated") {
                        send(this.player1, RATING_UPDATE, {
                            rating: outcome.whiteRating,
                            change: outcome.whiteChange
                        });
                        send(this.player2, RATING_UPDATE, {
                            rating: outcome.blackRating,
                            change: outcome.blackChange
                        });
                    }
                    return;
                } catch (err) {
                    console.error(`completeGame failed (attempt ${attempt}) for ${this.gameId}`, err);
                    await new Promise((r) => setTimeout(r, attempt * 500));
                }
            }
            console.error(`completeGame gave up for ${this.gameId}; ratings NOT updated`);
        }

        private broadcast(type: string, payload: object) {
            send(this.player1, type, payload);
            send(this.player2, type, payload);
        }
    }