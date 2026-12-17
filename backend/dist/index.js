import { WebSocketServer } from "ws";
import { GameManager } from "./GameManager.js";
const wss = new WebSocketServer({
    host: "0.0.0.0",
    port: 8080
});
const gameManager = new GameManager();
wss.on("connection", (ws, req) => {
    var _a;
    const url = new URL((_a = req.url) !== null && _a !== void 0 ? _a : "/", "http://localhost");
    const playerId = url.searchParams.get("playerId");
    console.log("player connected:", playerId);
    gameManager.addUser(ws, playerId !== null && playerId !== void 0 ? playerId : "");
});
