import { WebSocketServer } from "ws";
import { GameManager } from "./GameManager.js";

const wss = new WebSocketServer({
    host: "0.0.0.0",
    port: 8080
});

const gameManager = new GameManager();

wss.on("connection", (ws, req) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const playerId = url.searchParams.get("playerId");
  console.log("player connected:", playerId);
  gameManager.addUser(ws, playerId ?? "");
});
