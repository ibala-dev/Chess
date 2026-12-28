import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";

type Person = { userId: string; name: string };
type Request = { id: string; userId: string; name: string };

@Injectable()
export class FriendsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService
    ) {}

    private accepted(by: string, requesterId: string) {
        return this.notifications.notify(requesterId, "friend-accepted", { userId: by });
    }

    async getFriends(me: string) {
        const rows = await this.prisma.friendship.findMany({
            where: { OR: [{ requesterId: me }, { addresseeId: me }] },
            orderBy: { createdAt: "desc" }
        });
        const otherOf = (r: { requesterId: string; addresseeId: string }) =>
            r.requesterId === me ? r.addresseeId : r.requesterId;

        const profiles = await this.prisma.userProfile.findMany({
            where: { userId: { in: rows.map(otherOf) } }
        });
        const names = new Map(profiles.map((p) => [p.userId, p.name]));

        const friends: Person[] = [];
        const requests: Request[] = [];
        const sentIds: string[] = [];

        for (const r of rows) {
            const other = otherOf(r);
            const name = names.get(other) ?? "Player";
            if (r.status === "ACCEPTED") friends.push({ userId: other, name });
            else if (r.addresseeId === me) requests.push({ id: r.id, userId: other, name });
            else sentIds.push(other);
        }
        return { friends, requests, sentIds };
    }
    async sendRequest(me: string, target: string): Promise<string> {
        if (!target || me === target) return "You can't add yourself";

        const exists = await this.prisma.userProfile.findUnique({ where: { userId: target } });
        if (!exists) return "User not found";

        const existing = await this.prisma.friendship.findFirst({
            where: {
                OR: [
                    { requesterId: me, addresseeId: target },
                    { requesterId: target, addresseeId: me }
                ]
            }
        });
        if (existing) {
            if (existing.status === "PENDING" && existing.addresseeId === me) {
                await this.prisma.friendship.update({
                    where: { id: existing.id },
                    data: { status: "ACCEPTED" }
                });
                void this.accepted(me, target);
                return "ok";
            }
            return "Already requested or already friends";
        }

        const row = await this.prisma.friendship.create({ data: { requesterId: me, addresseeId: target } });
        void this.notifications.notify(target, "friend-request", { requestId: row.id, fromUserId: me });
        return "ok";
    }

    async respond(me: string, id: string, accept: boolean) {
        const row = await this.prisma.friendship.findFirst({
            where: { id, addresseeId: me, status: "PENDING" }
        });
        if (!row) return false;
        if (accept) {
            await this.prisma.friendship.update({ where: { id }, data: { status: "ACCEPTED" } });
            void this.accepted(me, row.requesterId);
        } else {
            await this.prisma.friendship.delete({ where: { id } });
        }
        return true;
    }
}
