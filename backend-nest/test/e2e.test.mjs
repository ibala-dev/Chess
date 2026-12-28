import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { match, play, sleep, start } from "./harness.mjs";

let s;
before(async () => { s = await start(); });
after(async () => { await s.stop(); });

const post = (user, body) => ({ user, method: "POST", body: JSON.stringify(body) });

test("friend requests create notifications, pushed live and owned by the recipient", async () => {
    await s.api("/api/friends", { user: "carol" });
    const dave = await s.connect("dave");
    await sleep(200);
    assert.equal((await s.api("/api/friends/request", post("carol", { userId: "dave" }))).status, 200);
    const pushed = await dave.next("notification");
    assert.equal(pushed.notification.type, "friend-request");
    assert.equal(pushed.unreadCount, 1);

    const list = (await s.api("/api/notifications", { user: "dave" })).body;
    assert.equal(list.unreadCount, 1);
    const id = list.notifications[0].id;
    await s.api("/api/notifications/read", post("carol", { ids: [id] }));
    assert.equal((await s.api("/api/notifications", { user: "dave" })).body.unreadCount, 1, "not carol's to read");
    assert.equal((await s.api("/api/notifications/read", post("dave", { ids: [id] }))).body.unreadCount, 0);
    assert.equal((await s.api("/api/notifications/read", post("dave", { ids: "x" }))).status, 400);

    await s.api("/api/friends/respond", post("dave", { id: list.notifications[0].data.requestId, accept: true }));
    await sleep(200);
    assert.equal((await s.api("/api/notifications", { user: "carol" })).body.notifications[0].type, "friend-accepted");
    dave.ws.close();
});

test("spectators follow a matchmade game, are read-only and see the result", async () => {
    const a = await s.connect("erin"), b = await s.connect("frank");
    const [w, bl] = await match(a, b);
    const live = (await s.api("/api/games/live", { user: "gina" })).body.games;
    assert.equal(live.length, 1);
    const { gameId } = live[0];
    assert.equal((await s.api("/api/games/live")).status, 401);

    w.send("spectate-join", { gameId });
    assert.match((await w.next("spectate-error")).message, /own game/);

    let g = await s.connect("gina");
    const g2 = await s.connect("gina");
    g.send("spectate-join", { gameId });
    assert.equal((await g.next("spectate-state")).spectators, 1);
    g2.send("spectate-join", { gameId });
    assert.equal((await g2.next("spectate-state")).spectators, 1, "one person, two tabs");
    assert.equal((await w.next("spectator-count")).count, 1);

    await play(w, bl, "f2f3 e7e5");
    assert.equal((await g.next("spectate-move")).san, "f3");
    assert.equal((await g.next("spectate-move")).san, "e5");

    g.send("move", { from: "g2", to: "g4" });
    g.send("resign");
    g.send("rejoin");
    await sleep(300);
    assert.equal((await s.api("/api/games/live", { user: "gina" })).body.games[0].moveCount, 2);

    g.ws.close();
    g = await s.connect("gina");
    g.send("spectate-join", { gameId });
    assert.deepEqual((await g.next("spectate-state")).moves, ["f3", "e5"]);
    g2.send("spectate-leave");
    await g2.next("spectate-left");

    await play(w, bl, "g2g4 d8h4");
    const over = await g.next("spectate-game-over");
    assert.deepEqual([over.winner, over.reason], ["black", "checkmate"]);
    g.send("spectate-join", { gameId });
    assert.equal((await g.next("spectate-game-over")).winner, "black");
    assert.equal((await s.api("/api/games/live", { user: "gina" })).body.games.length, 0);
    assert.equal((await w.next("notification")).notification.type, "match-result");
    for (const c of [a, b, g, g2]) c.ws.close();
});

test("private rooms are not listed or watchable", async () => {
    const a = await s.connect("hank"), b = await s.connect("ivy"), c = await s.connect("jo");
    a.send("create-room", { minutes: 10 });
    b.send("join-room", { roomId: (await a.next("room-created")).roomId });
    const { gameId } = await a.next("init-game");
    assert.deepEqual((await s.api("/api/games/live", { user: "jo" })).body.games, []);
    c.send("spectate-join", { gameId });
    assert.equal((await c.next("spectate-error")).message, "Game not found");
    a.send("resign");
    await b.next("game-over");
    for (const x of [a, b, c]) x.ws.close();
});

test("a finished game is never rated twice", async () => {
    const [id, white, black] = s.psql('select id, "whitePlayerId", "blackPlayerId" from "MatchHistory" limit 1').split("|");
    const { RankingService } = await import("../dist/ratings/ratings.service.js");
    const { PrismaPg } = await import("@prisma/adapter-pg");
    const { PrismaClient } = await import("../dist/generated/prisma/client.js");
    const url = `${process.env.PG_URL ?? "postgresql://postgres:pg@127.0.0.1:5432"}/chess_e2e`;
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    const before = s.psql('select sum(rating), sum("gamesPlayed") from "PlayerRanking"');
    const details = { gameId: id, whitePlayerId: white, blackPlayerId: black, minutes: 10, result: "WHITE_WIN" };
    assert.deepEqual(await new RankingService(prisma).completeGame(details), { status: "duplicate" });
    assert.equal(s.psql('select sum(rating), sum("gamesPlayed") from "PlayerRanking"'), before);
    await prisma.$disconnect();
});

test("games still work if the Notification table has not been migrated yet", async () => {
    s.psql('ALTER TABLE "Notification" RENAME TO "Notification_off"');
    const a = await s.connect("kim"), b = await s.connect("lee");
    const [w, bl] = await match(a, b);
    await play(w, bl, "f2f3 e7e5 g2g4 d8h4");
    await w.next("rating_update");
    s.psql('ALTER TABLE "Notification_off" RENAME TO "Notification"');
    a.ws.close(); b.ws.close();
});

test("oversized socket messages close the connection", async () => {
    const c = await s.connect("mia");
    const closed = new Promise((r) => c.ws.on("close", r));
    c.ws.send("x".repeat(20_000));
    assert.equal(await closed, 1009);
});

test("REST is rate limited, health is not", async () => {
    let status;
    for (let i = 0; i < 320 && status !== 429; i++) status = (await s.api("/api/games/live", { user: "ned" })).status;
    assert.equal(status, 429);
    assert.equal((await s.api("/health")).status, 200);
});

test("SIGTERM exits cleanly, and CORS_ORIGINS restricts REST and WebSocket", async () => {
    await s.connect("olga");
    await s.stop();
    assert.equal(s.child.exitCode === 0 || s.child.signalCode === "SIGTERM", true);

    const r = await start({ db: "chess_cors", port: 8099, env: { CORS_ORIGINS: "https://ok.example/" } });
    const origin = async (o) => (await r.api("/health", { headers: { origin: o } })).headers.get("access-control-allow-origin");
    assert.equal(await origin("https://ok.example"), "https://ok.example");
    assert.equal(await origin("https://bad.example"), null);
    const token = await r.token("p", "P");
    assert.equal((await r.open(`?token=${token}`, { origin: "https://bad.example" })).status, 403);
    const ok = await r.open(`?token=${token}`, { origin: "https://ok.example" });
    assert.equal(ok.status, 101);
    ok.ws.close();
    await r.stop();
});
