import { prisma } from "../utils/db.js";

type Person = { userId: string; name: string };
type Request = { id: string; userId: string; name: string };

export async function getFriends(me: string) {
    const rows = await prisma.friendship.findMany({
        where: { OR: [{ requesterId: me }, { addresseeId: me }] },
        orderBy: { createdAt: "desc" }
    });
    const otherOf = (r: { requesterId: string; addresseeId: string }) =>
        r.requesterId === me ? r.addresseeId : r.requesterId;

    const profiles = await prisma.userProfile.findMany({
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
export async function sendRequest(me: string, target: string): Promise<string> {
    if (!target || me === target) return "You can't add yourself";

    const exists = await prisma.userProfile.findUnique({ where: { userId: target } });
    if (!exists) return "User not found";

    const existing = await prisma.friendship.findFirst({
        where: {
            OR: [
                { requesterId: me, addresseeId: target },
                { requesterId: target, addresseeId: me }
            ]
        }
    });
    if (existing) {
        if (existing.status === "PENDING" && existing.addresseeId === me) {
            await prisma.friendship.update({
                where: { id: existing.id },
                data: { status: "ACCEPTED" }
            });
            return "ok";
        }
        return "Already requested or already friends";
    }

    await prisma.friendship.create({ data: { requesterId: me, addresseeId: target } });
    return "ok";
}

export async function respond(me: string, id: string, accept: boolean) {
    const row = await prisma.friendship.findFirst({
        where: { id, addresseeId: me, status: "PENDING" }
    });
    if (!row) return false;
    if (accept) {
        await prisma.friendship.update({ where: { id }, data: { status: "ACCEPTED" } });
    } else {
        await prisma.friendship.delete({ where: { id } });
    }
    return true;
}