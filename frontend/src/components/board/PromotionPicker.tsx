import type { PieceSymbol } from "chess.js";
import { PIECES } from "./pieces";

export function PromotionPicker({ color, onPick, onCancel }: {
  color: string;
  onPick: (piece: PieceSymbol) => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-3 flex items-center justify-center gap-2">
      {(["q", "r", "b", "n"] as const).map((p) => (
        <button
          key={p}
          className="h-14 w-14 cursor-pointer rounded bg-[#CEAE82] text-4xl"
          style={{ color: color === "w" ? "#fff" : "#38352f" }}
          onClick={() => onPick(p)}
        >
          {PIECES[p]}
        </button>
      ))}
      <button className="cursor-pointer text-white" onClick={onCancel}>Cancel</button>
    </div>
  );
}