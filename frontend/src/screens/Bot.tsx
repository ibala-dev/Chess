import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { Sidebar } from "../components/Sidebar";
import { authClient } from '../lib/neon';
const ENGINE_PATH = "/stockfish/stockfish-19-lite-single.js";
const LEVELS = {
  easy: { label: "Easy", skill: 1, depth: 2 },
  medium: { label: "Medium", skill: 8, depth: 8 },
  hard: { label: "Hard", skill: 16, depth: 12 },
} as const;

type Level = keyof typeof LEVELS;

export function Bot() {
  const { data: session} = authClient.useSession();
   const displayName = session?.user?.name ||  session?.user?.email?.split("@")[0] || "Guest";
  const [fen, setFen] = useState(new Chess().fen());
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [level, setLevel] = useState<Level>("medium");
  const [playerColor, setPlayerColor] = useState<"w" | "b">("w");
  const [engineReady, setEngineReady] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [resigned, setResigned] = useState(false);

  const engine = useRef<Worker | null>(null);
  const asked = useRef<string | null>(null); 

  const chess = new Chess(fen);
  const over = chess.isGameOver() || resigned;
  const botTurn = chess.turn() !== playerColor;
  useEffect(() => {
    const worker = new Worker(ENGINE_PATH);
    engine.current = worker;

    worker.onmessage = (event: MessageEvent<string>) => {
      const line = String(event.data);

      if (line === "readyok") setEngineReady(true);

      if (line.startsWith("bestmove")) {
        const move = line.split(" ")[1];
        const position = asked.current;
        asked.current = null;
        setThinking(false);
        if (!position || !move || move === "(none)") return;

        setFen((current) => {
          if (current !== position) return current; 
          const next = new Chess(current);
          try {
            const done = next.move({
              from: move.slice(0, 2),
              to: move.slice(2, 4),
              promotion: move[4],
            });
            setLast({ from: done.from, to: done.to });
            return next.fen();
          } catch {
            return current;
          }
        });
      }
    };

    worker.postMessage("uci");
    worker.postMessage("isready");
    return () => worker.terminate();
  }, []);

  useEffect(() => {
    if (!engineReady) return;
    engine.current?.postMessage(`setoption name Skill Level value ${LEVELS[level].skill}`);
  }, [level, engineReady]);
  useEffect(() => {
    if (!engineReady || over || !botTurn || asked.current) return;
    asked.current = fen;
    setThinking(true);
    const timer = setTimeout(() => {
      engine.current?.postMessage(`position fen ${fen}`);
      engine.current?.postMessage(`go depth ${LEVELS[level].depth}`);
    }, 400);
    return () => clearTimeout(timer);
  }, [fen, engineReady, over, botTurn, level]);

  const onMove = ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
    if (over || botTurn || thinking) return;
    try {
      const next = new Chess(fen);
      const done = next.move({ from, to, promotion });
      setLast({ from: done.from, to: done.to });
      setFen(next.fen());
    } catch {
    }
  };

  const newGame = () => {
    engine.current?.postMessage("stop");
    asked.current = null;
    setThinking(false);
    setResigned(false);
    setLast(null);
    setFen(new Chess().fen());
  };

  let status = "Your move";
  if (!engineReady) status = "Loading bot...";
  else if (resigned) status = "You resigned. Bot wins.";
  else if (chess.isCheckmate()) status = chess.turn() === playerColor ? "Checkmate. Bot wins." : "Checkmate. You win!";
  else if (chess.isDraw()) status = "Draw.";
  else if (botTurn) status = "Bot is thinking...";

  const top = playerColor === "w" ? "Bot" : displayName;
  const bottom = playerColor === "w" ? displayName : "Bot";

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-3 lg:flex-row lg:items-stretch">
        <div className="flex w-full max-w-[calc(100dvh-8rem)] flex-col justify-center gap-2">
          <div className="text-white text-2xl font-bold">{top}</div>
          <ChessBoard
            board={chess.board()}
            fen={fen}
            lastMove={last}
            myColor={playerColor}
            onMove={onMove}
          />
          <div className="text-white text-2xl font-bold">{bottom}</div>
        </div>

        <aside className="flex w-full max-w-lg flex-col gap-3 rounded-lg bg-[#262522] p-4 lg:w-72">
          <p className="text-lg font-semibold text-white">{status}</p>

          <label className="text-sm text-stone-300">
            Level
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as Level)}
              className="mt-1 w-full rounded bg-stone-700 p-3 text-white"
            >
              {Object.entries(LEVELS).map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>

          <label className="text-sm text-stone-300">
            Play as
            <select
              value={playerColor}
              onChange={(e) => {
                setPlayerColor(e.target.value as "w" | "b");
                newGame();
              }}
              className="mt-1 w-full rounded bg-stone-700 p-3 text-white"
            >
              <option value="w">White</option>
              <option value="b">Black</option>
            </select>
          </label>

          <Button onClick={newGame}>New game</Button>
          {!over && <Button color="bg-red-600 hover:bg-red-700" onClick={() => setResigned(true)}>Resign</Button>}
        </aside>
      </main>
    </div>
  );
}