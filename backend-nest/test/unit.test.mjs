import assert from "node:assert/strict";
import { mock, test } from "node:test";
import "reflect-metadata";
import { Game } from "../dist/games/game.js";
import { MatchmakingService } from "../dist/matchmaking/matchmaking.service.js";
import { ratingDelta } from "../dist/ratings/elo.js";

const socket = () => ({ readyState: 1, sent: [], send(d) { this.sent.push(JSON.parse(d)); } });
const noop = async () => {};
const game = (minutes) => {
    const ended = [];
    const deps = {
        prisma: { game: { upsert: noop, update: noop }, move: { createMany: noop } },
        ranking: { completeGame: async () => ({ status: "duplicate" }) },
        onMove: () => {},
        onEnd: (_g, winner, reason) => ended.push({ winner, reason })
    };
    const white = socket(), black = socket();
    return { g: new Game(deps, white, black, "W", "B", minutes), white, black, ended };
};

for (const minutes of [10, 15, 30]) {
    test(`${minutes}-minute clock flags the side to move, exactly once`, () => {
        mock.timers.enable({ apis: ["setTimeout", "Date"] });
        const { g, white, ended } = game(minutes);
        g.makeMove(white, { from: "e2", to: "e4" });
        mock.timers.tick(minutes * 60_000 - 1);
        assert.equal(ended.length, 0);
        mock.timers.tick(1);
        g.forfeit(white);
        assert.deepEqual(ended, [{ winner: "white", reason: "timeout" }]);
        mock.timers.reset();
    });
}

test("elo keeps the original K-factors and rating floor", () => {
    assert.equal(ratingDelta(1200, 1200, 1, 0), 20);
    assert.equal(ratingDelta(1200, 1200, 1, 20), 10);
    assert.equal(ratingDelta(2400, 2400, 1, 20), 5);
    assert.equal(ratingDelta(100, 100, 0, 0), 0);
});

test("matchmaking pairs within the window, which widens over time", async () => {
    mock.timers.enable({ apis: ["setInterval", "Date"] });
    const ratings = { a: 1000, b: 1200 };
    const service = new MatchmakingService({
        playerRanking: { findUnique: async ({ where }) => ({ rating: ratings[where.userId_minutes.userId] }) }
    });
    const found = [];
    service.start((m) => found.push(m));
    await service.join("a", 10);
    await service.join("b", 10);
    await assert.rejects(service.join("a", 10), /Already in queue/);
    mock.timers.tick(1000);
    assert.equal(found.length, 0);
    for (let i = 0; i < 20; i++) mock.timers.tick(1000);
    assert.equal(found.length, 1);
    service.stop();
    mock.timers.reset();
});
