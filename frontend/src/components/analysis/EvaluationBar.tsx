import { winPercent } from "../../lib/analysis";
import { formatScore, scoreToCp, type Score } from "../../lib/engine";

function barLabel(score: Score) {
  if ("mate" in score) return `#${Math.abs(score.mate)}`;
  if (Math.abs(score.cp) >= 10000) return score.cp > 0 ? "1-0" : "0-1";
  return (Math.abs(score.cp) / 100).toFixed(1);
}

export function EvaluationBar({ score, flipped }: { score: Score; flipped: boolean }) {
  const cp = scoreToCp(score);
  const white = winPercent(cp); 
  const whiteAhead = cp >= 0;
  const labelAtBottom = whiteAhead !== flipped;

  return (
    <div className={`rv-bar${flipped ? " flipped" : ""}`} role="img" aria-label={`Evaluation ${formatScore(score)}`}>
      <div className="rv-bar-white" style={{ height: `${white}%` }} />
      <span className={`rv-bar-label ${labelAtBottom ? "bottom" : "top"} ${whiteAhead ? "on-white" : "on-black"}`}>{barLabel(score)}</span>
    </div>
  );
}
