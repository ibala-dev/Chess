// Runs one scripted session and prints a normalized transcript, so two servers can be diffed.
// Usage: node test/parity.mjs <server entry file>
import { MATE, STALEMATE, match, play, sleep, start } from "./harness.mjs";

const out = [];
const log = (label, value) => {
    const text = JSON.stringify(value, (key, v) => {
        if (["timestamp", "date"].includes(key)) return "<time>";
        if (/^(white|black)Time$/.test(key)) return Math.round(v / 10000) * 10000;
        return v;
    });
    out.push(`${label} ${text.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<uuid>").replace(/"roomId":"\w+"/, '"roomId":"<room>"')}`);
};
const s = await start({ entry: process.argv[2], db: "chess_parity", port: 8098 });

const rest = async (label, path, opts) => {
    const r = await s.api(path, opts);
    log(label, [r.status, r.body, r.headers.get("access-control-allow-origin"), r.headers.get("content-type")?.split(";")[0]]);
    return r;
};
const post = (body) => ({ method: "POST", body });

await rest("health", "/health");
await rest("options", "/api/friends", { method: "OPTIONS" });
await rest("unknown", "/nope");
for (const p of ["/api/friends", "/api/users/search?q=ab", "/api/profile/x"]) await rest("noauth " + p, p);
await rest("noauth post", "/api/friends/request", post("{}"));
await rest("bad bearer", "/api/friends", { headers: { authorization: "Bearer junk" } });
for (const u of ["alice", "bob"]) await rest("list " + u, "/api/friends", { user: u });
await rest("search short", "/api/users/search?q=b", { user: "alice" });
await rest("search", "/api/users/search?q=bo", { user: "alice" });
await rest("req self", "/api/friends/request", { user: "alice", ...post('{"userId":"alice"}') });
await rest("req missing", "/api/friends/request", { user: "alice", ...post('{"userId":"zzz"}') });
await rest("req bad json", "/api/friends/request", { user: "alice", ...post("{oops") });
await rest("req ok", "/api/friends/request", { user: "alice", ...post('{"userId":"bob"}') });
await rest("req dup", "/api/friends/request", { user: "alice", ...post('{"userId":"bob"}') });
const pending = await rest("pending", "/api/friends", { user: "bob" });
await rest("sent", "/api/friends", { user: "alice" });
await rest("respond bad", "/api/friends/respond", { user: "bob", ...post('{"id":"nope","accept":true}') });
await rest("respond ok", "/api/friends/respond", { user: "bob", ...post(JSON.stringify({ id: pending.body.requests[0].id, accept: true })) });
await rest("friends", "/api/friends", { user: "bob" });

log("ws no token", (await s.open("")).status);
log("ws bad token", (await s.open("?token=junk")).status);
log("ws expired", (await s.open(`?token=${await s.token("a", "A", { expires: "-1h" })}`)).status);
log("ws wrong audience", (await s.open(`?token=${await s.token("a", "A", { audience: "x" })}`)).status);
log("ws other path", (await s.open(`some/path?token=${await s.token("p", "P")}`)).status);

// Only the player-facing messages; notification events are a new addition.
const dump = (label, ...clients) => clients.forEach((c, i) => {
    log(`${label} ${i ? "black" : "white"}`, c.all.filter((m) => m.type !== "notification"));
    c.all.length = c.unread.length = 0;
});

let a = await s.connect("alice"), b = await s.connect("bob");
a.send("find-match", { minutes: 15 }); await a.next("queued");
a.send("find-match", { minutes: 15 }); await a.next("error");
a.send("cancel-match"); await a.next("queue-cancelled");
dump("cancel", a);

// checkmate, rated
let [w, bl] = await match(a, b);
w.send("find-match", { minutes: 10 }); await w.next("error");
bl.send("move", { from: "e7", to: "e5" }); // not their turn
w.send("move", { from: "e2", to: "e5" }); // illegal
w.ws.send("not json");
await play(w, bl, MATE);
await w.next("rating_update"); await bl.next("rating_update");
dump("mate", w, bl);
const winner = w.user;
await sleep(300);

// stalemate, rated, 30 minutes
[w, bl] = await match(a, b, 30);
await play(w, bl, STALEMATE);
await w.next("game-over"); await w.next("rating_update"); await bl.next("rating_update");
await sleep(300);
dump("stalemate", w, bl);

// private room, unrated, resign
a.send("create-room", { minutes: 15 });
const { roomId } = await a.next("room-created");
a.send("join-room", { roomId }); // own room: ignored
b.send("join-room", { roomId });
await a.next("init-game"); await b.next("init-game");
await play(a, b, "d2d4 d7d5");
b.send("resign");
await a.next("game-over"); await b.next("game-over");
dump("room", a, b);

// reconnect mid game, then abandonment forfeit
a.send("create-room", {});
const room2 = (await a.next("room-created")).roomId;
b.send("join-room", { roomId: room2 });
await a.next("init-game"); await b.next("init-game");
await play(a, b, "e2e4 e7e5");
b.ws.close(); await sleep(200);
b = await s.connect("bob");
b.send("rejoin");
log("reconnect", await b.next("reconnect"));
await play(a, b, "g1f3 b8c6");
b.ws.close();
log("abandoned", await a.next("game-over", 33_000));

for (const u of ["alice", "bob"]) {
    const r = await s.api(`/api/profile/${u}`, { user: u });
    // games between the same pair alternate random colours, so report the colour-independent parts
    log("profile " + (u === winner ? "mate-winner" : "mate-loser"), [r.status, r.body.totalGames,
        r.body.ratings.map(({ history, ...x }) => [x, history.length]), r.body.games.map((g) => [g.minutes, g.outcome, g.moves])]);
}
log("rows", [s.psql('select count(*) from "Game"'), s.psql('select count(*) from "Move"'),
    s.psql('select count(*) from "MatchHistory"'), s.psql('select count(*) from "RatingHistory"'),
    s.psql('select result from "Game" order by 1').split("\n")]);
log("upserted", s.psql('select "userId", name from "UserProfile" order by 1'));

await s.stop();
console.log(out.sort((x, y) => (x.startsWith("profile") && y.startsWith("profile") ? x.localeCompare(y) : 0)).join("\n"));
process.exit(0);
