import { prisma } from "../utils/db.js";

export async function upsertUser(userId: string, name: string) {
    await prisma.userProfile.upsert({
        where: { userId },
        update: { name },
        create: { userId, name }
    });
}

export async function searchUsers(query: string, meId: string) {
    return prisma.userProfile.findMany({
        where: {
            userId: { not: meId },
            name: { contains: query, mode: "insensitive" }
        },
        orderBy: { name: "asc" },
        take: 10,
        select: { userId: true, name: true }
    });
}