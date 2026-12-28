import type { OnModuleDestroy } from "@nestjs/common";
import { type OnGatewayConnection, type OnGatewayDisconnect, type OnGatewayInit, WebSocketGateway } from "@nestjs/websockets";
import type WebSocket from "ws";
import type { Server } from "ws";
import { GameManager } from "../games/game-manager.service.js";
import { UsersService } from "../users/users.service.js";
import type { AuthedRequest } from "./chess-ws.adapter.js";
import { ConnectionsService } from "./connections.service.js";

const HEARTBEAT_MS = 30_000;
const BURST = 30;
const PER_SECOND = 10;

/**
 * Messages are `{ type, payload }`, so they are read from the raw socket rather
 * than @SubscribeMessage (which expects Nest's `{ event, data }`).
 */
@WebSocketGateway()
export class GameGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
    private alive = new WeakSet<WebSocket>();
    private users = new WeakMap<WebSocket, string>();
    private heartbeat?: NodeJS.Timeout;

    constructor(
        private readonly games: GameManager,
        private readonly usersService: UsersService,
        private readonly connections: ConnectionsService
    ) {}

    afterInit(server: Server) {
        // Drop half-open connections so they do not pile up in memory.
        this.heartbeat = setInterval(() => {
            for (const socket of server.clients) {
                if (!this.alive.has(socket)) {
                    socket.terminate();
                    continue;
                }
                this.alive.delete(socket);
                socket.ping();
            }
        }, HEARTBEAT_MS);
    }

    handleConnection(socket: WebSocket, req: AuthedRequest) {
        const user = req.user!;
        this.alive.add(socket);
        this.users.set(socket, user.id);
        socket.on("pong", () => this.alive.add(socket));
        socket.on("error", (err) => console.log("socket error", err.message));

        let tokens = BURST;
        let last = Date.now();
        socket.on("message", (data) => {
            const now = Date.now();
            tokens = Math.min(BURST, tokens + ((now - last) / 1000) * PER_SECOND);
            last = now;
            if (tokens < 1) return;
            tokens -= 1;
            try {
                this.games.handleMessage(socket, data.toString());
            } catch (err) {
                console.error("message failed", err);
            }
        });

        this.usersService
            .upsertUser(user.id, user.name)
            .catch((err) => console.error("upsertUser failed", err));
        this.connections.add(user.id, socket);
        this.games.addUser(socket, user.id, user.name);
    }

    handleDisconnect(socket: WebSocket) {
        const userId = this.users.get(socket);
        if (userId) this.connections.remove(userId, socket);
        this.games.removeUser(socket);
    }

    onModuleDestroy() {
        clearInterval(this.heartbeat);
    }
}
