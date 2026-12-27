import type { GameAnalysis } from "../../lib/analysis";
import { explainMove } from "../../lib/Explain";
import { formatScore } from "../../lib/engine";
import { CLASS_INFO, ClassIcon } from "./MoveClassification";

export function MoveExplanation({ analysis, ply, showBest }: { analysis: GameAnalysis; ply: number; showBest: boolean }) {
  const here = analysis.evals[ply];
  const review = ply > 0 ? analysis.reviews[ply - 1] : null;

  if (!review) {
    return (
      <section className="rv-card" aria-live="polite">
        <h2 className="rv-h">Starting position</h2>
        <p className="rv-muted">Select a move, use the arrows, or click the graph to see what the engine thinks of it.</p>
        <p className="rv-eval">{formatScore(here.score)}</p>
      </section>
    );
  }

  const { facts } = explainMove(review, analysis.evals[ply - 1]);
  const info = CLASS_INFO[review.classification];
  return (
    <section className="rv-card" aria-live="polite">
      <h2 className="rv-h rv-verdict" style={{ color: info.color }}>
        <ClassIcon cls={review.classification} size={24} />
        <span>
          {Math.ceil(ply / 2)}{review.color === "w" ? "." : "..."} {review.san} · {info.label}
        </span>
      </h2>
      <ul className="rv-facts">
        {facts.map((f) => <li key={f}>{f}</li>)}
      </ul>
      {showBest && here.line.length > 0 && <p className="rv-suggest">Engine suggestion for this position: {here.line.join(" ")}</p>}
    </section>
  );
}
