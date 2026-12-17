# Multiplayer Chess

A real-time two-player chess app.

## Features
- Sign up and sign in with Neon Auth
- Live play over WebSockets, with legal moves enforced on the server
- Random matchmaking and private invite links
- Player clocks, resignation and pawn promotion
- Reconnect within 30 seconds after a refresh
- Legal move, last move and check highlights
- Move history, with games saved to a database

## Tech stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, chess.js
- **Backend:** Node.js, TypeScript, ws, chess.js
- **Database:** Neon (PostgreSQL) with Prisma
- **Auth:** Neon Auth

## Run locally

You need a Neon project with Auth enabled.

Backend:

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
DATABASE_URL="your-neon-connection-string"
```

Then:

```bash
npx prisma migrate dev
npx prisma generate
npx tsc -b
node dist/index.js
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_NEON_AUTH_URL="your-neon-auth-url"
```

Then:

```bash
npm run dev
```

The server runs on port 8080. To play locally, open the address Vite prints in two browser windows, sign in, and click **Play** in each.

## Limitations
- Active games are held in memory, so restarting the server ends them.
- Login is checked only in the frontend. The WebSocket server does not verify users yet.

## Planned
- Server-side auth verification
- Player ratings
- Game history page
- Online deployment
