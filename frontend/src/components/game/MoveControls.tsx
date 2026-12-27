import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";

export function MoveControls({ ply, total, isLive, san, newMoves, onFirst, onPrevious, onNext, onLatest }: {
  ply: number;
  total: number;
  isLive: boolean;
  san: string | null; 
  newMoves: number;
  onFirst: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onLatest: () => void;
}) {
  const label = ply === 0 ? "Start position" : `Move ${Math.ceil(ply / 2)} · ${ply % 2 === 0 ? "…" : ""}${san ?? ""}`;
  return (
    <div className="mc">
      {!isLive && (
        <div className="mc-notice" role="status">
          <span>
            {newMoves > 0
              ? newMoves === 1 ? "New move available" : `${newMoves} new moves available`
              : "Viewing an earlier position. The game is still going."}
          </span>
          <button className="mc-link" onClick={onLatest}>Back to latest</button>
        </div>
      )}
      <div className="mc-bar" role="group" aria-label="Move navigation">
        <button className="mc-btn" onClick={onFirst} disabled={ply === 0} aria-label="First move" title="First move (Home)"><ChevronFirst size={20} /></button>
        <button className="mc-btn" onClick={onPrevious} disabled={ply === 0} aria-label="Previous move" title="Previous move (←)"><ChevronLeft size={20} /></button>
        <span className="mc-label" aria-live="polite" aria-label={`${label}, position ${ply} of ${total}`}>
          <span>{label}</span>
          <small>{ply} / {total}</small>
        </span>
        <button className="mc-btn" onClick={onNext} disabled={isLive} aria-label="Next move" title="Next move (→)"><ChevronRight size={20} /></button>
        <button className="mc-btn" onClick={onLatest} disabled={isLive} aria-label="Latest move" title="Latest move (End)"><ChevronLast size={20} /></button>
      </div>
    </div>
  );
}
