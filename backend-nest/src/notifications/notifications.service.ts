import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { ConnectionsService } from "../websocket/connections.service.js";

export type NotificationType = "friend-request" | "friend-accepted" | "match-result";

@Injectable()
export class NotificationsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly connections: ConnectionsService
    ) {}

    /** Never throws: a notification must not break a game or a friend request. */
    async notify(userId: string, type: NotificationType, data: Record<string, string | number>) {
        try {
            const notification = await this.prisma.notification.create({ data: { userId, type, data } });
            const unreadCount = await this.unreadCount(userId);
            this.connections.emit(userId, "notification", { notification, unreadCount });
        } catch (err) {
            console.error(`notification ${type} failed`, err instanceof Error ? err.message : err);
        }
    }

    unreadCount(userId: string) {
        return this.prisma.notification.count({ where: { userId, readAt: null } });
    }

    list(userId: string) {
        return this.prisma.notification.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: 50
        });
    }

    /** Marks the given ids, or everything when ids is omitted. Only the owner's rows. */
    async markRead(userId: string, ids?: string[]) {
        await this.prisma.notification.updateMany({
            where: { userId, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
            data: { readAt: new Date() }
        });
        return this.unreadCount(userId);
    }
}
