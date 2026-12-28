import { Injectable } from "@nestjs/common";
import type WebSocket from "ws";
import { send } from "./send.js";

/** Every open socket per user, for server-initiated events. */
@Injectable()
export class ConnectionsService {
    private sockets = new Map<string, Set<WebSocket>>();

    add(userId: string, socket: WebSocket) {
        const set = this.sockets.get(userId) ?? new Set<WebSocket>();
        this.sockets.set(userId, set.add(socket));
    }

    remove(userId: string, socket: WebSocket) {
        const set = this.sockets.get(userId);
        set?.delete(socket);
        if (set?.size === 0) this.sockets.delete(userId);
    }

    emit(userId: string, type: string, payload: object) {
        for (const socket of this.sockets.get(userId) ?? []) send(socket, type, payload);
    }
}
