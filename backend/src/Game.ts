import WebSocket from "ws";
import { Chess } from "chess.js";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
export class Game {
    private dbId = 0;
    private queue: Promise<unknown> = Promise.resolve();
    private save(task: () => Promise<unknown>) {
    this.queue = this.queue.then(task).catch(console.error);
}
    public player1: WebSocket;
    public player2: WebSocket;
    private board: Chess;
    constructor(player1: WebSocket, player2: WebSocket) {
        this.player1 = player1;
        this.player2 = player2;
        this.board = new Chess();
        this.player1.send(JSON.stringify({ type: "init-game", payload: { color: "white" } }));
        this.player2.send(JSON.stringify({ type: "init-game", payload: { color: "black" } }));
        this.save(async () => {
    this.dbId = (await prisma.game.create({ data: {} })).id;
})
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
        return;
        }

        const history = this.board.history();
        const number = history.length;
        const san = history[number - 1];
        this.save(() => prisma.move.create({ data: { gameId: this.dbId, number, san } }));
        this.broadcast({ type: "move", payload: move });

        if (this.board.isGameOver()) {
            const winner = this.board.isCheckmate()
                ? (this.board.turn() === "w" ? "black" : "white")
                : "draw";
            this.broadcast({ type: "game-over", payload: { winner } });
            this.save(() => prisma.game.update({ where: { id: this.dbId }, data: { result: winner } }));
        }
    }
        
    private broadcast(message: object) {
        const data = JSON.stringify(message);
        this.player1.send(data);
        this.player2.send(data);
    }
}