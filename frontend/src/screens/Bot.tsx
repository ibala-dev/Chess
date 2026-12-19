import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/board/ChessBoard";
import { Sidebar } from "../components/Sidebar";
import { authClient } from '../lib/neon';
const ENGINE_PATH = "/stockfish/stockfish-19-lite-single.js";
const LEVELS = {
  easy: { label: "Easy", skill: 0, time: 100 },
  medium: { label: "Medium", skill: 10, time: 500 },
  hard: { label: "Hard", skill: 20, time: 1500 },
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
  const [started, setStarted] = useState(false);
  const [closed, setClosed] = useState(false);

  const engine = useRef<Worker | null>(null);
  const asked = useRef<string | null>(null); 

  const chess = new Chess(fen);
  const over = chess.isGameOver() || resigned;
  const botTurn = chess.turn() !== playerColor;
  const showSetup = !started || over;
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
  if (!engineReady || !started || over || !botTurn) return;
  setThinking(true);
  const timer = setTimeout(() => {
    asked.current = fen;
    engine.current?.postMessage(`position fen ${fen}`);
    engine.current?.postMessage(`go movetime ${LEVELS[level].time}`);
  }, 400);
  return () => clearTimeout(timer);
}, [fen, engineReady, started, over, botTurn, level]);
  const onMove = ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
    if (!started || over || botTurn || thinking) return;
    try {
      const next = new Chess(fen);
      const done = next.move({ from, to, promotion });
      setLast({ from: done.from, to: done.to });
      setFen(next.fen());
    } catch {
    }
  };

  const startGame = () => {
    engine.current?.postMessage("stop");
    asked.current = null;
    setThinking(false);
    setResigned(false);
    setLast(null);
    setFen(new Chess().fen());
    setStarted(true);
  };

  let status = "Your move";
  if (!engineReady) status = "Loading bot...";
  else if (!started) status = "Choose a level and colour";
  else if (resigned) status = "You resigned. Bot wins.";
  else if (chess.isCheckmate()) status = chess.turn() === playerColor ? "Checkmate. Bot wins." : "Checkmate. You win!";
  else if (chess.isDraw()) status = "Draw.";
  else if (botTurn) status = "Bot is thinking...";

  const top = playerColor === "w" ? "Bot" : displayName;
  const bottom = playerColor === "w" ? displayName : "Bot";

  return (
 <div className="app-shell">
  <Sidebar />
  <main className="bot-layout app-main">
      <aside className="bot-panel">
        <p className="bot-status">{status}</p>

        {showSetup && (
          <>
            <label className="bot-label">
              Level
              <select
                className="bot-select"
                value={level}
                onChange={(e) => setLevel(e.target.value as Level)}
              >
                {Object.entries(LEVELS).map(([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </label>

            <label className="bot-label">
              Play as
              <select
                className="bot-select"
                value={playerColor}
                onChange={(e) => setPlayerColor(e.target.value as "w" | "b")}
              >
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>

            <button className="bot-btn" onClick={startGame}>
              {started ? "Play again" : "Start game"}
            </button>
          </>
        )}

        {!showSetup && (
          <button className="bot-btn bot-btn-danger" onClick={() => setResigned(true)}>
            Resign
          </button>
        )}
      </aside>

      <div className="bot-board">
        <div className="text-white text-2xl font-bold pb-5">{top}</div>
        <ChessBoard
          board={chess.board()}
          fen={fen}
          lastMove={last}
          myColor={playerColor}
          onMove={onMove}
        />
        <div className="text-white text-2xl font-bold pt-5">{bottom}</div>
      </div>
    </main>
  </div>
  );
}