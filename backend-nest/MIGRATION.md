# ChessLive backend: NestJS migration

## Read first
- Source: `main` of ibala-dev/Chess. The backend there is `backend/`, not `app/backend/`. The `backup-before-sync-20261225` branch has no backend differences.
- No local project was available, so nothing was compared against it. If your local backend is newer than `main`, those changes must be ported.
- The new backend is in `backend-nest/`. `backend/` and `frontend/` are unchanged.
- **Did not exist in the old code, so not built:** messaging (`messages.ts` only holds event-name constants), draw offers/acceptance, game invitations, cancel request, remove friend, user-facing move-history or leaderboard endpoints.
- **New:** spectators, notifications. The frontend has no UI for either yet.

## Old file -> new location (under src/)
| Old | New |
|---|---|
| index.ts | main.ts, app.setup.ts, app.module.ts, websocket/*, users/, friends/, health/, common/ |
| auth.ts | auth/auth.service.ts, auth.guard.ts |
| Game.ts | games/game.ts |
| GameManager.ts | games/game-manager.service.ts |
| GameRecorder.ts | games/game-recorder.ts |
| messages.ts | games/messages.ts |
| services/FriendService.ts | friends/friends.service.ts |
| services/MatchmakingService.ts | matchmaking/matchmaking.service.ts |
| services/ProfileService.ts | users/profile.service.ts |
| services/RankingServices.ts | ratings/ratings.service.ts |
| services/UserService.ts | users/users.service.ts |
| types/MatchDetails.ts | ratings/match-details.ts |
| utils/db.ts | database/prisma.service.ts |
| utils/elo.ts | ratings/elo.ts |

`src/index.ts` now only imports `main.js`, so `node dist/index.js` still works.

## REST
All errors keep the `{ "error": "..." }` shape.
| Endpoint | Auth | Status |
|---|---|---|
| GET /health | no | same |
| OPTIONS * | no | same (204) |
| GET /api/users/search?q= | yes | same |
| GET /api/profile/:userId | yes | same |
| GET /api/friends | yes | same |
| POST /api/friends/request `{userId}` | yes | same |
| POST /api/friends/respond `{id, accept}` | yes | same |
| GET /api/games/live | yes | new: `{games:[{gameId,whiteName,blackName,minutes,moveCount,spectators}]}` |
| GET /api/notifications | yes | new: `{notifications, unreadCount}` (latest 50) |
| POST /api/notifications/read `{ids?}` | yes | new: `{ok, unreadCount}`; no ids = all |

## WebSocket (native ws, `?token=<JWT>`, `{type, payload}`)
Unchanged client -> server: find-match, cancel-match, create-room, join-room, move, resign, rejoin.
Unchanged server -> client: queued, queue-cancelled, room-created, init-game, move, game-over, reconnect, rating_update, error.

New (the current frontend ignores unknown types):
- client -> server: `spectate-join {gameId}`, `spectate-leave`
- server -> spectator: spectate-state, spectate-move, spectate-game-over, spectate-left, spectate-error
- server -> spectators and players: spectator-count
- server -> user: `notification {notification, unreadCount}` (friend-request, friend-accepted, match-result)

To reconnect as a spectator, send spectate-join again. Finished results are kept in memory for 5 minutes. Only matchmade games are public; room games are private.

## Behaviour changes (hardening)
- Socket messages limited to 16 KB and about 10/s (burst 30); excess is dropped.
- REST limited to 300 requests/minute per IP (/health exempt).
- Dead sockets are detected by a 30 s ping, which starts the normal 30 s abandon timer.
- `move` forwards only from, to, promotion.
- Unexpected matchmaking errors are reported as "Server error" instead of the internal message.
- A database error on /api/profile now returns 500 (the old code left it unhandled).
- Optional `CORS_ORIGINS` allowlist for REST and WebSocket. Unset = allow all, as before.
- An empty 204 reply no longer carries a Content-Type header.

## Database
Existing models, migrations, adapter, DATABASE_URL and DIRECT_URL are unchanged. One additive migration, `20261228000000_add_notifications`, creates the `Notification` table. Until it is applied, games and friends work, notification writes are logged as failed, and /api/notifications returns 500.

Before applying it: take a Neon branch as a backup, then run `npx prisma migrate status`. Only the Notification migration should be pending. If it reports anything else, stop. Then `npm run db:deploy`. Never run `db:migrate` (`migrate dev`) against production.

## Environment variables
| Name | Required | Use |
|---|---|---|
| DATABASE_URL | yes | pooled Neon URL, runtime |
| DIRECT_URL | yes | direct Neon URL, Prisma CLI |
| NEON_AUTH_URL | yes | JWT verification |
| CORS_ORIGINS | no | e.g. https://your-app.vercel.app |
| PORT | set by Render | default 8080 |

## Render
- Root Directory: `backend-nest`
- Build: `npm ci --include=dev && npm run build`
- Start: `npm start`
- Health check path: `/health`
- Rollback: set Root Directory back to `backend` with the previous commands. The extra table does not affect the old server.

Use one instance: queues, games, rooms and spectators are in memory. A deploy or restart ends live games, as before. Deploy when quiet.

## Tests
`npm run build`, `npm test` (5 unit), `npm run test:e2e` (8, needs local PostgreSQL, set PG_URL; refuses remote hosts).
`node test/parity.mjs <entry.js>` prints a transcript; diff old vs new (random match colours differ).

Not tested: real Neon database, real Neon Auth tokens, Render, the React app in a browser.

## Existing issues found, preserved on purpose
1. **Starting rating mismatch.** The database default is 1200, but profile and matchmaking assume 1000. A new player shows 1000, then is rated from 1200.
2. A second tab of the same user can create or join a room while already in a game.
3. A rating write that fails 3 times is only logged.
4. Old SQLite file `backend/prisma/dev.db` and generated Prisma code are committed to Git.
5. `npm audit` reports 4 high findings through the Prisma CLI's dependencies; the offered fix is a major Prisma upgrade.
