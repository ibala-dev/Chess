import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/board/ChessBoard";
import { Sidebar } from "../components/Sidebar";
import { authClient } from "../lib/neon";
import { engineProblem, useEngine } from "../hooks/useEngine";
import { formatScore, type Score } from "../lib/engine";
import "../styles/engine.css";

type PlayedMove = { from: string; to: string; promotion?: string };

// elo: the engine is limited to this rating (1320 to 3190). null = full strength.
const STRENGTHS = {
  easy: { label: "Easy", elo: 1320 },
  medium: { label: "Medium", elo: 1800 },
  hard: { label: "Hard", elo: 2400 },
  max: { label: "Maximum", elo: null },
} as const;

const THINK_TIMES = {
  fast: { label: "Fast (0.3 s per move)", ms: 300 },
  normal: { label: "Normal (1 s per move)", ms: 1000 },
  slow: { label: "Slow (3 s per move)", ms: 3000 },
} as const;

type Strength = keyof typeof STRENGTHS;
type ThinkTime = keyof typeof THINK_TIMES;

const uciToMove = (uci: string): PlayedMove => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotion: uci[4],
});

export function Bot() {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const displayName = session?.user?.name || session?.user?.email?.split("@")[0] || "Guest";
  const { engine, status: engineStatus, error: engineError } = useEngine();

  const [moves, setMoves] = useState<PlayedMove[]>([]);
  const [strength, setStrength] = useState<Strength>("medium");
  const [thinkTime, setThinkTime] = useState<ThinkTime>("normal");
  const [playerColor, setPlayerColor] = useState<"w" | "b">("w");
  const [started, setStarted] = useState(false);
  const [resigned, setResigned] = useState(false);
  const [hinting, setHinting] = useState(false);
  const [hint, setHint] = useState<{ fen: string; from: string; to: string; text: string } | null>(null);

  // the whole game is rebuilt from the list of moves, so we always have its full history
  const game = useMemo(() => {
    const g = new Chess();
    for (const m of moves) g.move(m);
    return g;
  }, [moves]);

  const fen = game.fen();
  const over = game.isGameOver() || resigned;
  const botTurn = game.turn() !== playerColor;
  const thinking = engineStatus === "ready" && started && !over && botTurn; // computed, so it never lags behind the board
  const showSetup = !started || over;
  const lastMove = moves[moves.length - 1] ?? null;
  const activeHint = hint && hint.fen === fen ? hint : null; // a hint is only valid for its own position
  const problem = engineProblem(engineStatus, engineError);

  // the computer plays whenever it is its turn
  useEffect(() => {
    if (engineStatus !== "ready" || !started || over || !botTurn) return;
    const instance = engine.current;
    if (!instance) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      instance
        .search({ fen, movetime: THINK_TIMES[thinkTime].ms, elo: STRENGTHS[strength].elo })
        .then((result) => {
          if (cancelled || result.cancelled || !result.bestmove) return;
          const best = result.bestmove;
          setMoves((list) => [...list, uciToMove(best)]);
        })
        .catch(() => {});
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      instance.stop();
    };
  }, [fen, engineStatus, started, over, botTurn, strength, thinkTime, engine]);

  const onMove = ({ from, to, promotion }: PlayedMove) => {
    if (!started || over || botTurn || thinking) return;
    try {
      new Chess(fen).move({ from, to, promotion }); // throws when the move is illegal
      setMoves((list) => [...list, { from, to, promotion }]);
    } catch {
      // illegal move: ignore it
    }
  };

  const startGame = () => {
    engine.current?.stop();
    setMoves([]);
    setResigned(false);
    setHint(null);
    setStarted(true);
  };

  // asks the engine, at full strength, for the best move for the player
  const showHint = async () => {
    const instance = engine.current;
    if (!instance || thinking || hinting || over || botTurn) return;
    const target = fen;
    setHinting(true);
    try {
      const result = await instance.search({ fen: target, movetime: 1000 });
      if (result.cancelled || !result.bestmove || !result.lines[0]) return;
      const move = uciToMove(result.bestmove);
      const san = new Chess(target).move(move).san;
      const sign = playerColor === "w" ? 1 : -1; // show the score from the player's side
      const raw = result.lines[0].score;
      const score: Score = "cp" in raw ? { cp: raw.cp * sign } : { mate: raw.mate * sign };
      setHint({ fen: target, from: move.from, to: move.to, text: `${san} (${formatScore(score)})` });
    } catch {
      // the engine stopped or is unavailable: no hint
    } finally {
      setHinting(false);
    }
  };

  // the review shows the player names, so put them in the PGN headers
  const analyse = () => {
    const white = playerColor === "w" ? displayName : botName;
    const black = playerColor === "w" ? botName : displayName;
    game.setHeader("White", white);
    game.setHeader("Black", black);
    navigate("/analyze", { state: { pgn: game.pgn() } });
  };

  let message = "Your move";
  if (engineStatus === "loading") message = "Loading the engine...";
  else if (engineStatus !== "ready") message = "Engine unavailable";
  else if (!started) message = "Choose a level and colour";
  else if (resigned) message = "You resigned. The computer wins.";
  else if (game.isCheckmate()) message = game.turn() === playerColor ? "Checkmate. The computer wins." : "Checkmate. You win!";
  else if (game.isDraw()) message = "Draw.";
  else if (botTurn) message = "The computer is thinking...";

  // the board always shows the player's own pieces at the bottom, whichever colour they play
  const botName = `Stockfish (${STRENGTHS[strength].label})`;
  const top = botName;
  const bottom = displayName;

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="bot-layout app-main">
        <aside className="bot-panel">
          <p className="bot-status">{message}</p>
          {problem && <p className="bot-error">{problem}</p>}

          {showSetup && (
            <>
              <label className="bot-label">
                Strength
                <select className="bot-select" value={strength} onChange={(e) => setStrength(e.target.value as Strength)}>
                  {Object.entries(STRENGTHS).map(([key, { label }]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="bot-label">
                Thinking time
                <select className="bot-select" value={thinkTime} onChange={(e) => setThinkTime(e.target.value as ThinkTime)}>
                  {Object.entries(THINK_TIMES).map(([key, { label }]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="bot-label">
                Play as
                <select className="bot-select" value={playerColor} onChange={(e) => setPlayerColor(e.target.value as "w" | "b")}>
                  <option value="w">White</option>
                  <option value="b">Black</option>
                </select>
              </label>

              <button className="bot-btn" disabled={engineStatus !== "ready"} onClick={startGame}>
                {started ? "Play again" : "Start game"}
              </button>
            </>
          )}

          {!showSetup && (
            <>
              <button className="bot-btn bot-btn-quiet" disabled={botTurn || thinking || hinting} onClick={showHint}>
                {hinting ? "Thinking..." : "Best move"}
              </button>
              {activeHint && <p className="bot-hint">Best move: {activeHint.text}</p>}
              <button className="bot-btn bot-btn-danger" onClick={() => setResigned(true)}>Resign</button>
            </>
          )}

          {over && moves.length > 0 && (
            <button className="bot-btn bot-btn-quiet" onClick={analyse}>Analyse game</button>
          )}

          <p className="engine-credit">
            The computer is <a href="https://stockfishchess.org" target="_blank" rel="noreferrer">Stockfish</a>,
            running in your browser under the GPL-3.0 licence (<a href="/stockfish/COPYING.txt" target="_blank" rel="noreferrer">licence text</a>).
          </p>
        </aside>

        <div className="bot-board">
          <div className="text-white text-2xl font-bold pb-5">{top}</div>
          <ChessBoard
            board={game.board()}
            fen={fen}
            lastMove={lastMove}
            hint={activeHint}
            myColor={playerColor}
            onMove={onMove}
          />
          <div className="text-white text-2xl font-bold pt-5">{bottom}</div>
        </div>
      </main>
    </div>
  );
}
