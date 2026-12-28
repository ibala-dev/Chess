import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class UsersService {
    constructor(private readonly prisma: PrismaService) {}

    async upsertUser(userId: string, name: string) {
        await this.prisma.userProfile.upsert({
            where: { userId },
            update: { name },
            create: { userId, name }
        });
    }

    searchUsers(query: string, meId: string) {
        return this.prisma.userProfile.findMany({
            where: { userId: { not: meId }, name: { contains: query, mode: "insensitive" } },
            orderBy: { name: "asc" },
            take: 10,
            select: { userId: true, name: true }
        });
    }
}
