import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Saves one game to the database, one write at a time and in order
export class GameRecorder {
    private dbId = 0;
    private queue: Promise<unknown> = Promise.resolve();

    constructor() {
        this.save(async () => {
            this.dbId = (await prisma.game.create({ data: {} })).id;
        });
    }

    move(number: number, san: string) {
        this.save(() => prisma.move.create({ data: { gameId: this.dbId, number, san } }));
    }

    result(result: string) {
        this.save(() => prisma.game.update({ where: { id: this.dbId }, data: { result } }));
    }

    private save(task: () => Promise<unknown>) {
        this.queue = this.queue.then(task).catch(console.error);
    }
}