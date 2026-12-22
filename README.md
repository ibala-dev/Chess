# ChessLive

A real-time multiplayer chess web app with accounts, a Stockfish bot, puzzles and lessons.

## Features

- **Accounts:** sign up and sign in with email code or Google (Neon Auth)
- **Online play:** real-time games over WebSockets, with legal moves enforced on the server
- **Matchmaking:** random matches for 10, 15 or 30 minutes (players are paired by time control), plus private invite links
- **Game details:** player names, live clocks, whose turn it is, move history, resign, and a result card showing the winner and why (checkmate, time, resignation, left the game)
- **Reconnect:** refresh the page and return to your game within 30 seconds
- **Secure server:** the WebSocket server verifies each player's Neon Auth token, so only signed-in users can connect
- **Play the bot:** Stockfish running in the browser, with Easy, Medium and Hard levels and a choice of colour
- **Puzzles:** solve tactics puzzles from a built-in set (data from the Lichess puzzle database)
- **Learn:** short interactive lessons on piece moves and basic checkmates
- **Sounds:** move, capture, check, castle and game-over sounds, generated in the browser
- **Games saved** to a Neon Postgres database

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, chess.js |
| Backend | Node.js, TypeScript, ws, chess.js, jose |
| Database | Neon (PostgreSQL) with Prisma |
| Auth | Neon Auth |
| Bot | Stockfish (WebAssembly, in a Web Worker) |

## Project structure

```
chess/
├── backend/
│   ├── prisma/schema.prisma
│   └── src/
│       ├── index.ts          # HTTP + WebSocket server, token check
│       ├── auth.ts           # verifies Neon Auth tokens
│       ├── GameManager.ts    # matchmaking, rooms, reconnects
│       ├── Game.ts           # one game: moves, clocks, result
│       └── services/         # ratings (Elo) and matchmaking
└── frontend/
    ├── public/stockfish/     # Stockfish engine files
    └── src/
        ├── screens/          # Game, Bot, Puzzles, Learn, Landing
        ├── components/       # Sidebar, ChessBoard, Button, ...
        ├── hooks/            # useSocket, useChessGame
        └── lib/              # Neon auth client, sounds
```

## Run locally

You need Node.js 20 or newer, and a [Neon](https://neon.com) project with **Auth** enabled.

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
DATABASE_URL="your-neon-connection-string"
NEON_AUTH_URL="your-neon-auth-url"
```

Then create the tables, build and start the server:

```bash
npx prisma migrate dev
npx prisma generate
npx tsc -b
node --env-file=.env dist/index.js
```

The server runs on port 8080.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_NEON_AUTH_URL="your-neon-auth-url"
VITE_WS_URL="ws://localhost:8080"
```

If `frontend/public/stockfish/` is empty, copy the engine files into it:

```powershell
Copy-Item node_modules\stockfish\bin\stockfish-19-lite-single.* public\stockfish\
```

Then start the app:

```bash
npm run dev
```

Open the address Vite prints. To test an online game, sign in with **two different accounts**, for example one in a normal window and one in a private window, and press **Start** in both.

> Never commit your `.env` files. They contain your database connection string.

## Notes

- Active games are kept in memory, so restarting the server ends them.
- Invite-link games and random matches are separate; only random matches will count towards ratings.
- `@neondatabase/neon-js` is a deprecated package name. The maintained replacement is `@neon/neon-js`.

## Roadmap

- [x] Accounts and login check on the WebSocket server
- [x] Random matchmaking by time control and invite links
- [x] Bot, puzzles and lessons
- [x] Sounds
- [ ] Elo ratings and a profile page with rating graph and game history
- [ ] Mute button, and sounds in the bot, puzzles and lessons
- [ ] Draw offers and rematch
- [ ] Mobile layout polish
- [ ] Deployment (secure `wss://`, trusted domains, own Google OAuth credentials)

## Credits and licences

- Chess rules by [chess.js](https://github.com/jhlywa/chess.js)
- Bot by [Stockfish](https://stockfishchess.org), which is licensed under the **GPLv3**
- Puzzles from the [Lichess puzzle database](https://database.lichess.org/#puzzles)
- Authentication by [Neon Auth](https://neon.com/docs/auth)
