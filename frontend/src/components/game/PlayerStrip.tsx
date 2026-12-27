import type { PieceSymbol } from "chess.js";
import { CapturedPieces } from "./CapturedPieces";

export function PlayerStrip({ name, rating, advantage, captured, capturedColor, clock, active }: {
  name: string;
  rating?: number | null; 
  advantage: number; 
  captured: PieceSymbol[];
  capturedColor: "w" | "b";
  clock: string;
  active: boolean;
}) {
  return (
    <div className={`player-row ps${active ? " active" : ""}`}>
      <span className="ps-avatar" aria-hidden="true">{(name || "?").trim().charAt(0).toUpperCase()}</span>
      <div className="ps-info">
        <p className="ps-line">
          <span className="ps-name">{name}</span>
          {rating != null && <span className="ps-rating">({rating})</span>}
          {advantage > 0 && <span className="ps-adv" aria-label={`Ahead by ${advantage}`}>+{advantage}</span>}
        </p>
        <CapturedPieces pieces={captured} color={capturedColor} />
      </div>
      <span className="player-clock">{clock}</span>
    </div>
  );
}
