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

    const game = this.games.find(g => g.player1 === socket || g.player2 === socket);
    if (game && !game.isOver()) {
        const isWhite = game.player1 === socket;
        const opponent = isWhite ? game.player2 : game.player1;
        opponent.send(JSON.stringify({
            type: "game-over",
            payload: { winner: isWhite ? "black" : "white" }
        }));
    }
    this.games = this.games.filter(g => g !== game);
}
        private addHandler(socket: WebSocket) {
          socket.on("error", (err) => console.log("socket error", err));
            socket.on("message", (data) => {
                let message: any;
                try {
             message = JSON.parse(data.toString());
                } catch (err) {
                 return;
                }
                    if (!message) return;
                if (message.type === "init-game") {
                    if (this.games.some(g => (g.player1 === socket || g.player2 === socket) && !g.isOver())) return;
                    if (this.pendingUser && this.pendingUser !== socket) {
                        this.games.push(new Game(this.pendingUser, socket));
                        this.pendingUser = null;;
                    } else {
                        this.pendingUser = socket;
                    }
                }

                if (message.type === "move") {
                    const game = this.games.find(g => g.player1 === socket || g.player2 === socket);
                    if (!game) {
                        return;
                    }
                
                    if (!message.payload?.from || !message.payload?.to) return;
                    game.MakeMove(socket, message.payload);
                if (game.isOver()) {
                this.games = this.games.filter(g => g !== game);
                        }
                } 
                 if (message.type === "resign") {
    const game = this.games.find(
        g => g.player1 === socket || g.player2 === socket
    );

                if (!game) return;
                    const isWhite = game.player1 === socket;
                const winner = isWhite ? "black" : "white";

                    const gameOverMessage = JSON.stringify({
                    type: "game-over",
                    payload: { winner }
                 });

                game.player1.send(gameOverMessage);
                game.player2.send(gameOverMessage);

                    this.games = this.games.filter(g => g !== game);

                    console.log(`${winner} won by resignation`);
}   
                
            });
        }
        
    }
