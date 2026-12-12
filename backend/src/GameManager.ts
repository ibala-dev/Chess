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
            this.games = this.games.filter(g => g.player1 !== socket && g.player2 !== socket);
            if (this.pendingUser === socket) {
                this.pendingUser = null;
            }
        }

        private addHandler(socket: WebSocket) {
            socket.on("message", (data) => {
                const message = JSON.parse(data.toString());
                console.log("received:", message);

                if (message.type === "init-game") {
                    if (this.pendingUser && this.pendingUser !== socket) {
                        this.games.push(new Game(this.pendingUser, socket));
                        this.pendingUser = null;
                        console.log("Game created");
                    } else {
                        this.pendingUser = socket;
                        console.log("Waiting for another player");
                    }
                }

                if (message.type === "move") {
                    const game = this.games.find(g => g.player1 === socket || g.player2 === socket);
                    if (!game) {
                        console.log("No game for this tab");
                        return;
                    }
                    game.MakeMove(socket, message.payload);
                }
            });
        }
    }