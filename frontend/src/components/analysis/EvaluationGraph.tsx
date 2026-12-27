import { useRef } from "react";
import { winPercent, type MoveReview, type PositionEval } from "../../lib/analysis";
import { formatScore, scoreToCp } from "../../lib/engine";
import { CLASS_INFO } from "./MoveClassification";

const W = 600;
const H = 120;

export function EvaluationGraph({ evals, reviews, ply, onSelect }: {
  evals: PositionEval[];
  reviews: MoveReview[];
  ply: number;
  onSelect: (ply: number) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const last = evals.length - 1;

  const x = (i: number) => (last === 0 ? 0 : (i / last) * W);
  const y = (i: number) => H - (winPercent(scoreToCp(evals[i].score)) / 100) * H;
  const line = evals.map((_, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(i).toFixed(1)}`).join(" ");

  const pick = (clientX: number) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const share = (clientX - box.left) / box.width;
    onSelect(Math.min(last, Math.max(0, Math.round(share * last))));
  };

  return (
    <svg
      ref={svg}
      className="rv-graph"
      viewBox={`0 0 ${W} ${H}`}
      role="slider"
      tabIndex={0}
      aria-label="Evaluation graph. Use the left and right arrow keys to move through the game."
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={ply}
      aria-valuetext={`Position ${ply} of ${last}, evaluation ${formatScore(evals[ply].score)}`}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        pick(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && pick(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <rect className="rv-graph-bg" x="0" y="0" width={W} height={H} />
      <path className="rv-graph-area" d={`${line} L${W},${H} L0,${H} Z`} />
      <line className="rv-graph-mid" x1="0" y1={H / 2} x2={W} y2={H / 2} />
      <path className="rv-graph-line" d={line} />

      {reviews
        .filter((r) => CLASS_INFO[r.classification].notable)
        .map((r) => (
          <circle key={r.ply} cx={x(r.ply)} cy={y(r.ply)} r={3.5} fill={CLASS_INFO[r.classification].color} className="rv-graph-dot" />
        ))}

      <line className="rv-graph-cursor" x1={x(ply)} y1="0" x2={x(ply)} y2={H} />
      <circle className="rv-graph-now" cx={x(ply)} cy={y(ply)} r={5} />
    </svg>
  );
}
