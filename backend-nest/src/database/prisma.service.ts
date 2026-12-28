import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

@Injectable()
export class PrismaService extends PrismaClient implements OnApplicationShutdown {
    constructor() {
        super({
            adapter: new PrismaPg({
                connectionString: process.env.DATABASE_URL,
                connectionTimeoutMillis: 15_000,
                max: 10
            })
        });
    }

    async onApplicationShutdown() {
        await this.$disconnect();
    }
}
