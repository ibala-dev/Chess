import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Eye, EyeOff, FlipVertical2, RefreshCw, Repeat2 } from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { AnalysisBoard } from "../components/analysis/AnalysisBoard";
import { EvaluationBar } from "../components/analysis/EvaluationBar";
import { EvaluationGraph } from "../components/analysis/EvaluationGraph";
import { GameReviewSummary } from "../components/analysis/GameReviewSummary";
import { MoveExplanation } from "../components/analysis/MoveExplanation";
import { MoveList } from "../components/analysis/MoveList";
import { analyseGame, type GameAnalysis } from "../lib/analysis";
import { engineProblem, useEngine } from "../hooks/useEngine";
import "../styles/engine.css";
import "../styles/review.css";

const DEPTHS = {
  quick: { label: "Quick (0.2 s per move)", ms: 200 },
  standard: { label: "Standard (0.5 s per move)", ms: 500 },
  deep: { label: "Deep (1.5 s per move)", ms: 1500 },
} as const;
type Depth = keyof typeof DEPTHS;

export function Analyze() {
  const location = useLocation();
  const initialPgn = (location.state as { pgn?: string } | null)?.pgn ?? "";
  const { engine, status: engineStatus, error: engineError } = useEngine();

  const [pgnText, setPgnText] = useState(initialPgn);
  const [analysedPgn, setAnalysedPgn] = useState(""); // the game on screen, for "Re-analyse"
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
        setAnalysedPgn(pgn);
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

  const last = analysis ? analysis.evals.length - 1 : 0;

  // keyboard: left/right step through the game, Home/End jump to the ends
  useEffect(() => {
    if (!analysis) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "TEXTAREA" || tag === "SELECT" || tag === "INPUT") return;
      if (e.key === "ArrowLeft") setPly((p) => Math.max(0, p - 1));
      else if (e.key === "ArrowRight") setPly((p) => Math.min(last, p + 1));
      else if (e.key === "Home") setPly(0);
      else if (e.key === "End") setPly(last);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [analysis, last]);

  const current = analysis?.evals[ply];
  const review = analysis && ply > 0 ? analysis.reviews[ply - 1] : null;
  const names = analysis?.players ?? { white: "White", black: "Black" };
  const top = flipped ? names.white : names.black;
  const bottom = flipped ? names.black : names.white;

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="rv-page app-main">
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

        {phase === "done" && analysis && current && (
          <div className="rv">
            <header className="rv-top">
              <div>
                <h1 className="rv-title">Game review</h1>
                <p className="rv-muted">
                  {names.white} vs {names.black} · {Math.ceil(analysis.reviews.length / 2)} moves{analysis.result ? ` · ${analysis.result}` : ""}
                </p>
              </div>
              <div className="rv-tools">
                <button className="rv-tool" aria-pressed={showBest} onClick={() => setShowBest((s) => !s)}>
                  {showBest ? <EyeOff size={16} /> : <Eye size={16} />} {showBest ? "Hide best move" : "Show best move"}
                </button>
                <button className="rv-tool" aria-pressed={flipped} onClick={() => setFlipped((f) => !f)}>
                  <FlipVertical2 size={16} /> Flip board
                </button>
                <label className="rv-depth">
                  <span className="rv-sr">Depth of analysis</span>
                  <select value={depth} onChange={(e) => setDepth(e.target.value as Depth)} aria-label="Depth of analysis">
                    {Object.entries(DEPTHS).map(([key, { label }]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </label>
                <button className="rv-tool" onClick={() => void run(analysedPgn)}><RefreshCw size={16} /> Re-analyse</button>
                <button className="rv-tool" onClick={() => setPhase("input")}><Repeat2 size={16} /> Analyse another game</button>
              </div>
            </header>

            <div className="rv-grid">
              <div className="rv-left">
                <div className="rv-boardrow">
                  <EvaluationBar score={current.score} flipped={flipped} />
                  <div className="rv-boardcol">
                    <p className="rv-player"><span className={`rv-chip ${flipped ? "w" : "b"}`} />{top}</p>
                    <AnalysisBoard fen={current.fen} review={review} bestMove={showBest ? current.bestMove : null} flipped={flipped} />
                    <p className="rv-player"><span className={`rv-chip ${flipped ? "b" : "w"}`} />{bottom}</p>
                  </div>
                </div>

                <div className="rv-nav">
                  <button className="rv-navbtn" onClick={() => setPly(0)} disabled={ply === 0} aria-label="First position"><ChevronFirst size={20} /></button>
                  <button className="rv-navbtn" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0} aria-label="Previous move"><ChevronLeft size={20} /></button>
                  <button className="rv-navbtn" onClick={() => setPly((p) => Math.min(last, p + 1))} disabled={ply === last} aria-label="Next move"><ChevronRight size={20} /></button>
                  <button className="rv-navbtn" onClick={() => setPly(last)} disabled={ply === last} aria-label="Last position"><ChevronLast size={20} /></button>
                </div>

                <EvaluationGraph evals={analysis.evals} reviews={analysis.reviews} ply={ply} onSelect={setPly} />
              </div>

              <aside className="rv-right">
                <GameReviewSummary analysis={analysis} />
                <MoveExplanation analysis={analysis} ply={ply} showBest={showBest} />
                <section className="rv-card rv-listcard">
                  <h2 className="rv-h">Moves</h2>
                  <MoveList reviews={analysis.reviews} ply={ply} onSelect={setPly} />
                </section>
                <p className="engine-credit">
                  Analysis by <a href="https://stockfishchess.org" target="_blank" rel="noreferrer">Stockfish</a>, running in your browser under the GPL-3.0 licence (<a href="/stockfish/COPYING.txt" target="_blank" rel="noreferrer">licence text</a>).
                </p>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
