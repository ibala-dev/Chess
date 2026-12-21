import { useEffect, useState } from "react";
import type { RatingInfo } from "../../hooks/useChessGame";

export function RatingChange({ info }: { info: RatingInfo }) {
  const [shown, setShown] = useState(info.oldRating);
  const [phase, setPhase] = useState<"wait" | "count" | "done">("wait");

  useEffect(() => {
    setShown(info.oldRating);
    setPhase("wait");

    const diff = info.rating - info.oldRating;
    const dir = Math.sign(diff);
    const step = Math.max(1, Math.ceil(Math.abs(diff) / 30));
    let current = info.oldRating;
    let interval: ReturnType<typeof setInterval> | undefined;

    const start = setTimeout(() => {
      if (diff === 0) {
        setPhase("done");
        return;
      }
      setPhase("count");
      interval = setInterval(() => {
        current += dir * step;
        if ((dir > 0 && current >= info.rating) || (dir < 0 && current <= info.rating)) {
          current = info.rating;
          clearInterval(interval);
          setPhase("done");
        }
        setShown(current);
      }, 70);
    }, 700);

    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [info.oldRating, info.rating]);

  const tone = info.change > 0 ? "up" : info.change < 0 ? "down" : "flat";
  const arrow = info.change > 0 ? "▲" : info.change < 0 ? "▼" : "";
  const sign = info.change > 0 ? "+" : "";

  return (
    <div className="rating-change">
      <div className="rating-line">
        <span className={`rating-number ${phase} ${tone}`}>{shown}</span>
        {phase !== "wait" && (
          <span className={`rating-delta small ${tone} ${phase === "done" ? "land" : "slide"}`}>
            {arrow} {sign}
            {info.change}
          </span>
        )}
      </div>
      <span className="rating-label">Rating</span>
    </div>
  );
}