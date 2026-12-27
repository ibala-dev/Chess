import type { PieceSymbol } from "chess.js";
import { PIECES } from "../board/pieces";

const NAME: Record<PieceSymbol, [string, string]> = {
  p: ["pawn", "pawns"], n: ["knight", "knights"], b: ["bishop", "bishops"], r: ["rook", "rooks"], q: ["queen", "queens"], k: ["king", "kings"],
};

function describe(pieces: PieceSymbol[]) {
  if (pieces.length === 0) return "No captures";
  const counts = new Map<PieceSymbol, number>();
  for (const p of pieces) counts.set(p, (counts.get(p) ?? 0) + 1);
  return "Captured: " + [...counts].map(([p, n]) => `${n} ${NAME[p][n === 1 ? 0 : 1]}`).join(", ");
}


export function CapturedPieces({ pieces, color }: { pieces: PieceSymbol[]; color: "w" | "b" }) {
  return (
    <div className="cp-row" role="img" aria-label={describe(pieces)}>
      <span className="cp-label" aria-hidden="true">Captured</span>
      {pieces.length === 0 ? (
        <span className="cp-none" aria-hidden="true">–</span>
      ) : (
        pieces.map((piece, i) => (
          <span key={i} className={`cp cp-${color}${pieces[i - 1] === piece ? " stacked" : ""}`} data-piece={piece} aria-hidden="true">
            {PIECES[piece]}
          </span>
        ))
      )}
    </div>
  );
}
