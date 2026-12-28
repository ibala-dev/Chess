import type { PrismaService } from "../database/prisma.service.js";

export class GameRecorder {
    private queue: Promise<void> = Promise.resolve();

    constructor(
        private readonly prisma: PrismaService,
        private readonly gameId: string
    ) {
        this.save(async () => {
            await this.prisma.game.upsert({
                where: { id: this.gameId },
                update: {},
                create: { id: this.gameId }
            });
        });
    }

    move(number: number, san: string) {
        this.save(async () => {
            await this.prisma.move.createMany({
                data: [{ gameId: this.gameId, number, san }],
                skipDuplicates: true
            });
        });
    }

    result(result: string, pgn: string) {
        this.save(async () => {
            await this.prisma.game.update({
                where: { id: this.gameId },
                data: { result, pgn }
            });
        });
    }
    private save(task: () => Promise<void>) {
        this.queue = this.queue
            .then(task)
            .catch((err) => console.error(`GameRecorder failed for ${this.gameId}`, err));
    }
}
