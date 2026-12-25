import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/board/ChessBoard";
import { Sidebar } from "../components/Sidebar";
import { analyseGame, type GameAnalysis, type MoveQuality } from "../lib/analysis";
import { formatScore, scoreToCp } from "../lib/engine";
import { engineProblem, useEngine } from "../hooks/useEngine";
import "../styles/engine.css";

const DEPTHS = {
  quick: { label: "Quick (0.2 s per move)", ms: 200 },
  standard: { label: "Standard (0.5 s per move)", ms: 500 },
  deep: { label: "Deep (1.5 s per move)", ms: 1500 },
} as const;
type Depth = keyof typeof DEPTHS;

const QUALITY_LABEL: Record<MoveQuality, string> = {
  best: "Best move",
  good: "Good move",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};
const QUALITY_MARK: Record<MoveQuality, string> = { best: "", good: "", inaccuracy: "?!", mistake: "?", blunder: "??" };

const winPercent = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

export function Analyze() {
  const location = useLocation();
  const initialPgn = (location.state as { pgn?: string } | null)?.pgn ?? "";
  const { engine, status: engineStatus, error: engineError } = useEngine();

  const [pgnText, setPgnText] = useState(initialPgn);
  const [depth, setDepth] = useState<Depth>("standard");
  const [phase, setPhase] = useState<"input" | "running" | "done">("input");
  const [progress, setProgress] = useState({ done: 0, total: 1 });
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showBest, setShowBest] = useState(false);
  const [error, setError] = useState("");

  const abort = useRef<AbortController | null>(null);
  const autoStarted = useRef(false);
  const problem = engineProblem(engineStatus, engineError);

  const run = useCallback(
    async (pgn: string) => {
      const instance = engine.current;
      if (!instance) return;
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;

      setError("");
      setAnalysis(null);
      setPly(0);
      setShowBest(false);
      setProgress({ done: 0, total: 1 });
      setPhase("running");
      try {
        const result = await analyseGame(instance, pgn, {
          movetime: DEPTHS[depth].ms,
          signal: controller.signal,
          onProgress: (done, total) => setProgress({ done, total }),
        });
        if (controller.signal.aborted) return;
        setAnalysis(result);
        setPhase("done");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError((e as Error).message || "The analysis failed.");
        setPhase("input");
      }
    },
    [engine, depth]
  );

  // a game sent here from the bot page starts analysing as soon as the engine is ready
  useEffect(() => {
    if (initialPgn && engineStatus === "ready" && !autoStarted.current) {
      autoStarted.current = true;
      void run(initialPgn);
    }
  }, [engineStatus, initialPgn, run]);

  useEffect(() => () => abort.current?.abort(), []);

  const cancel = () => {
    abort.current?.abort();
    engine.current?.stop();
    setPhase("input");
  };

  // keyboard: left/right step through the game, Home/End jump to the ends
  useEffect(() => {
    if (!analysis) return;
    const last = analysis.evals.length - 1;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") setPly((p) => Math.max(0, p - 1));
      else if (e.key === "ArrowRight") setPly((p) => Math.min(last, p + 1));
      else if (e.key === "Home") setPly(0);
      else if (e.key === "End") setPly(last);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [analysis]);

  const current = analysis?.evals[ply];
  const review = analysis && ply > 0 ? analysis.reviews[ply - 1] : null;
  const previous = analysis && ply > 0 ? analysis.evals[ply - 1] : null;
  const lastMove = review ? { from: review.uci.slice(0, 2), to: review.uci.slice(2, 4) } : null;
  const bestMove = showBest && current?.bestMove ? { from: current.bestMove.slice(0, 2), to: current.bestMove.slice(2, 4) } : null;
  const position = current ? new Chess(current.fen) : null;
  const whitePercent = current ? winPercent(scoreToCp(current.score)) : 50;

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="an-layout app-main">
        {phase !== "done" && (
          <section className="an-card an-input">
            <h1 className="an-title">Game analysis</h1>
            <p className="an-muted">
              Paste a game in PGN format. Stockfish reviews every move in your browser and marks blunders, mistakes and
              inaccuracies. Games you finish against the computer open here automatically.
            </p>

            {problem && <p className="bot-error">{problem}</p>}
            {error && <p className="bot-error">{error}</p>}

            <textarea
              className="an-textarea"
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
              placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6"
              disabled={phase === "running"}
              rows={8}
            />

            <label className="bot-label">
              Depth of analysis
              <select className="bot-select" value={depth} onChange={(e) => setDepth(e.target.value as Depth)} disabled={phase === "running"}>
                {Object.entries(DEPTHS).map(([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </label>

            {phase === "running" ? (
              <>
                <progress className="an-progress" value={progress.done} max={progress.total} />
                <p className="an-muted">Analysing position {Math.min(progress.done + 1, progress.total)} of {progress.total}...</p>
                <button className="bot-btn bot-btn-quiet" onClick={cancel}>Cancel</button>
              </>
            ) : (
              <button className="bot-btn" disabled={engineStatus !== "ready" || !pgnText.trim()} onClick={() => run(pgnText)}>
                {engineStatus === "loading" ? "Loading the engine..." : "Analyse"}
              </button>
            )}
          </section>
        )}

        {phase === "done" && analysis && current && position && (
          <>
            <div className="an-main">
              <div className="an-bar" aria-label={`Evaluation ${formatScore(current.score)}`}>
                <div className={`an-bar-fill${flipped ? " top" : ""}`} style={{ height: `${whitePercent}%` }} />
              </div>
              <div className="an-board">
                <ChessBoard
                  board={position.board()}
                  fen={current.fen}
                  lastMove={lastMove}
                  hint={bestMove}
                  myColor={flipped ? "b" : "w"}
                  onMove={() => {}}
                  readOnly
                />
                <div className="an-controls">
                  <button className="an-icon" onClick={() => setPly(0)} disabled={ply === 0} aria-label="First position">⏮</button>
                  <button className="an-icon" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0} aria-label="Previous move">◀</button>
                  <button className="an-icon" onClick={() => setPly((p) => Math.min(analysis.evals.length - 1, p + 1))} disabled={ply === analysis.evals.length - 1} aria-label="Next move">▶</button>
                  <button className="an-icon" onClick={() => setPly(analysis.evals.length - 1)} disabled={ply === analysis.evals.length - 1} aria-label="Last position">⏭</button>
                  <button className="an-icon an-text" onClick={() => setFlipped((f) => !f)}>Flip board</button>
                </div>
              </div>
            </div>

            <aside className="an-side">
              <section className="an-card">
                <p className="an-eval">{formatScore(current.score)}</p>
                {review ? (
                  <>
                    <p className={`an-verdict q-${review.quality}`}>
                      {Math.ceil(ply / 2)}{review.color === "w" ? "." : "..."} {review.san} · {QUALITY_LABEL[review.quality]}
                    </p>
                    {review.quality !== "best" && review.bestSan && review.bestSan !== review.san && (
                      <p className="an-muted">
                        Better was <strong>{review.bestSan}</strong>
                        {previous && previous.line.length > 1 && <> — {previous.line.join(" ")}</>}
                      </p>
                    )}
                    {review.cpLoss > 0 && <p className="an-muted">Lost {review.cpLoss} centipawns compared with the best move.</p>}
                  </>
                ) : (
                  <p className="an-muted">Starting position. Use the arrows or the move list.</p>
                )}

                {current.bestMove && (
                  <>
                    <button className="bot-btn bot-btn-quiet" onClick={() => setShowBest((s) => !s)}>
                      {showBest ? "Hide best move" : "Show best move"}
                    </button>
                    {showBest && current.line.length > 0 && (
                      <p className="an-line">Suggested line: {current.line.join(" ")}</p>
                    )}
                  </>
                )}
              </section>

              <section className="an-card">
                <div className="an-moves">
                  {Array.from({ length: Math.ceil(analysis.reviews.length / 2) }, (_, row) => {
                    const white = analysis.reviews[row * 2];
                    const black = analysis.reviews[row * 2 + 1];
                    return (
                      <div className="an-row" key={row}>
                        <span className="an-num">{row + 1}.</span>
                        {[white, black].map((r, i) =>
                          r ? (
                            <button key={i} className={`an-move q-${r.quality}${ply === r.ply ? " current" : ""}`} onClick={() => setPly(r.ply)}>
                              {r.san}{QUALITY_MARK[r.quality]}
                            </button>
                          ) : (
                            <span key={i} />
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="an-card">
                <table className="an-summary">
                  <thead>
                    <tr><th></th><th>White</th><th>Black</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Best moves</td><td>{analysis.summary.w.best}</td><td>{analysis.summary.b.best}</td></tr>
                    <tr><td>Inaccuracies</td><td>{analysis.summary.w.inaccuracy}</td><td>{analysis.summary.b.inaccuracy}</td></tr>
                    <tr><td>Mistakes</td><td>{analysis.summary.w.mistake}</td><td>{analysis.summary.b.mistake}</td></tr>
                    <tr><td>Blunders</td><td>{analysis.summary.w.blunder}</td><td>{analysis.summary.b.blunder}</td></tr>
                    <tr><td>Average loss (cp)</td><td>{analysis.summary.w.avgCpLoss}</td><td>{analysis.summary.b.avgCpLoss}</td></tr>
                  </tbody>
                </table>
                <button className="bot-btn bot-btn-quiet" onClick={() => setPhase("input")}>Analyse another game</button>
              </section>

              <p className="engine-credit">
                Analysis by <a href="https://stockfishchess.org" target="_blank" rel="noreferrer">Stockfish</a>, running in your browser under the GPL-3.0 licence (<a href="/stockfish/COPYING.txt" target="_blank" rel="noreferrer">licence text</a>).
              </p>
            </aside>
          </>
        )}
      </main>
    </div>
  );
}
