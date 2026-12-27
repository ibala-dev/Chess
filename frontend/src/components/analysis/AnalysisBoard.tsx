import { Chess } from "chess.js";
import { ChessBoard } from "../board/ChessBoard";
import type { MoveReview } from "../../lib/analysis";
import { CLASS_INFO } from "./MoveClassification";

const centre = (square: string, flipped: boolean) => {
  const file = "abcdefgh".indexOf(square[0]);
  const rank = Number(square[1]);
  return flipped ? { x: 7 - file + 0.5, y: rank - 1 + 0.5 } : { x: file + 0.5, y: 8 - rank + 0.5 };
};

function Arrow({ from, to, flipped, color }: { from: string; to: string; flipped: boolean; color: string }) {
  const a = centre(from, flipped);
  const b = centre(to, flipped);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  const tip = { x: b.x - ux * 0.08, y: b.y - uy * 0.08 };
  const base = { x: tip.x - ux * 0.42, y: tip.y - uy * 0.42 };
  const tail = { x: a.x + ux * 0.25, y: a.y + uy * 0.25 };
  const left = { x: base.x - uy * 0.23, y: base.y + ux * 0.23 };
  const right = { x: base.x + uy * 0.23, y: base.y - ux * 0.23 };
  return (
    <g opacity="0.85" data-testid="best-arrow">
      <line x1={tail.x} y1={tail.y} x2={base.x} y2={base.y} stroke={color} strokeWidth="0.17" strokeLinecap="round" />
      <polygon points={`${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`} fill={color} />
    </g>
  );
}


export function AnalysisBoard({ fen, review, bestMove, flipped }: {
  fen: string;
  review: MoveReview | null;
  bestMove: string | null; 
  flipped: boolean;
}) {
  const lastMove = review ? { from: review.uci.slice(0, 2), to: review.uci.slice(2, 4) } : null;
  const best = bestMove ? { from: bestMove.slice(0, 2), to: bestMove.slice(2, 4) } : null;
  const badge = review ? CLASS_INFO[review.classification] : null;
  const badgeAt = lastMove ? centre(lastMove.to, flipped) : null;

  return (
    <div className="rv-board">
      <ChessBoard
        board={new Chess(fen).board()}
        fen={fen}
        lastMove={lastMove}
        hint={best}
        myColor={flipped ? "b" : "w"}
        onMove={() => {}}
        readOnly
      />
      <svg className="rv-board-overlay" viewBox="0 0 8 8" aria-hidden="true">
        {best && <Arrow from={best.from} to={best.to} flipped={flipped} color="#ffd23f" />}
        {badge && badgeAt && (
          <g data-testid="move-badge">
            <circle cx={badgeAt.x + 0.34} cy={badgeAt.y - 0.34} r="0.27" fill={badge.color} stroke="#ffffff" strokeWidth="0.04" />
            <text x={badgeAt.x + 0.34} y={badgeAt.y - 0.34} dy="0.1" textAnchor="middle" fontSize="0.3" fontWeight="800" fill={badge.ink}>
              {badge.symbol}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
