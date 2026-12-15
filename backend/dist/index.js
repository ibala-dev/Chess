"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ws_1 = require("ws");
const GameManager_1 = require("./GameManager");
const wss = new ws_1.WebSocketServer({
    host: "0.0.0.0",
    port: 8080
});
const gameManager = new GameManager_1.GameManager();
wss.on("connection", (ws, req) => {
    var _a;
    const url = new URL((_a = req.url) !== null && _a !== void 0 ? _a : "/", "http://localhost");
    const playerId = url.searchParams.get("playerId");
    console.log("player connected:", playerId);
    gameManager.addUser(ws, playerId !== null && playerId !== void 0 ? playerId : "");
});
