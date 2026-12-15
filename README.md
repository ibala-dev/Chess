# Multiplayer Chess

A real-time two-player chess app.

## Features
- Live play over WebSockets, with legal moves enforced on the server
- Random matchmaking and private invite links
- Player clocks, resignation and pawn promotion
- Reconnect within 30 seconds after a refresh
- Legal move, last move and check highlights
- Move history, with games saved to a database

## Tech stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, chess.js
- **Backend:** Node.js, TypeScript, ws, chess.js
- **Database:** SQLite with Prisma

## Run locally

Backend:

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
DATABASE_URL="file:./dev.db"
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
npm run dev
```

Open the address Vite prints in two tabs and click **Play** in each. The server runs on port 8080.

## Limitations
- Active games are held in memory, so restarting the server ends them.
- There are no user accounts yet.

## Planned
- Accounts and ratings
- Game history page
- Online deployment
