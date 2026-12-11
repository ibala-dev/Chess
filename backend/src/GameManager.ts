import WebSocket from "ws";
import { Game } from "./Game";

export class GameManager {
    private games: Game[] = [];
    private pendingUser: WebSocket | null = null;
    private users: WebSocket[] = [];
    addUser(socket: WebSocket) {
        this.users.push(socket);
        this.addHandler(socket);
    }

    removeUser(socket: WebSocket) {
        this.users = this.users.filter(user => user !== socket);

        if (this.pendingUser === socket) {
            this.pendingUser = null;
        }
    }

    private addHandler(socket: WebSocket) {
        socket.on("message", (data) => {
            const message = JSON.parse(data.toString());

            if (message.type === "INIT-GAME") {

                if (this.pendingUser) {
                    const game = new Game(
                        this.pendingUser,
                        socket
                    );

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
                const game = this.games.find(game => game.player1 === socket || game.player2 === socket)
                if (game) {
                    game.MakeMove(socket, message.Move)
                }
            }
        });

        socket.on("close", () => {
            this.removeUser(socket);
        });
    }
}