import { useEffect, useRef } from "react";
import type { MoveReview } from "../../lib/analysis";
import { CLASS_INFO, ClassIcon } from "./MoveClassification";

function Cell({ review, selected, onSelect }: { review: MoveReview; selected: boolean; onSelect: (ply: number) => void }) {
  const info = CLASS_INFO[review.classification];
  return (
    <button
      className={`rv-move${selected ? " current" : ""}`}
      data-ply={review.ply}
      aria-current={selected ? "true" : undefined}
      aria-label={`${Math.ceil(review.ply / 2)}${review.color === "w" ? "." : "..."} ${review.san}, ${info.label}`}
      title={info.label}
      onClick={() => onSelect(review.ply)}
    >
      <span className="rv-move-san">{review.san}</span>
      {info.notable ? <ClassIcon cls={review.classification} size={18} /> : <span className="rv-dot" style={{ background: info.color }} aria-hidden="true" />}
    </button>
  );
}

export function MoveList({ reviews, ply, onSelect }: { reviews: MoveReview[]; ply: number; onSelect: (ply: number) => void }) {
  const box = useRef<HTMLDivElement>(null);

  // keep the selected move in view by scrolling only this list, never the page
  useEffect(() => {
    const list = box.current;
    const item = list?.querySelector<HTMLElement>(`[data-ply="${ply}"]`);
    if (!list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [ply]);

  const rows = Math.ceil(reviews.length / 2);
  return (
    <div className="rv-moves" ref={box} role="group" aria-label="Moves">
      {Array.from({ length: rows }, (_, row) => {
        const white = reviews[row * 2];
        const black = reviews[row * 2 + 1];
        return (
          <div className="rv-row" key={row}>
            <span className="rv-num">{row + 1}.</span>
            <Cell review={white} selected={ply === white.ply} onSelect={onSelect} />
            {black ? <Cell review={black} selected={ply === black.ply} onSelect={onSelect} /> : <span />}
          </div>
        );
      })}
    </div>
  );
}
