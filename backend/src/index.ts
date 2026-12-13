import { WebSocketServer } from "ws";
import { GameManager } from "./GameManager";

const wss = new WebSocketServer({
    host: "0.0.0.0",
    port: 8080
});

const gameManager = new GameManager();

wss.on("connection", (ws) => {
    gameManager.addUser(ws);
    ws.on("close", () => gameManager.removeUser(ws)); 
});