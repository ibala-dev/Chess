import { useCallback, useEffect, useMemo, useState } from "react";
import { viewAt, type PositionView } from "../lib/material";

export interface GameView {
  ply: number; 
  total: number; 
  isLive: boolean; 
  newMoves: number; 
  position: PositionView; 
  first: () => void;
  previous: () => void;
  next: () => void;
  latest: () => void;
  goTo: (ply: number) => void;
}

export function useGameView(history: readonly string[], keyboard = true): GameView {
  const total = history.length;

  const [nav, setNav] = useState<{ ply: number | null; anchor: number }>({ ply: null, anchor: 0 });


  useEffect(() => {
    if (nav.ply !== null && nav.ply >= total) setNav({ ply: null, anchor: total });
  }, [nav.ply, total]);

  const isLive = nav.ply === null || nav.ply >= total;
  const ply = isLive ? total : (nav.ply as number);

  const goTo = useCallback(
    (target: number) =>
      setNav((prev) => {
        const clamped = Math.max(0, Math.min(Math.trunc(target), total));
        if (clamped >= total) return { ply: null, anchor: total };
        return { ply: clamped, anchor: prev.ply === null ? total : prev.anchor };
      }),
    [total]
  );

  const position = useMemo(() => viewAt(history, ply), [history, ply]);

  const first = useCallback(() => goTo(0), [goTo]);
  const previous = useCallback(() => goTo(ply - 1), [goTo, ply]);
  const next = useCallback(() => goTo(ply + 1), [goTo, ply]);
  const latest = useCallback(() => goTo(total), [goTo, total]);
  useEffect(() => {
    if (!keyboard) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === "ArrowLeft") previous();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "Home") first();
      else if (e.key === "End") latest();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, first, previous, next, latest]);

  return { ply, total, isLive, newMoves: isLive ? 0 : Math.max(0, total - nav.anchor), position, first, previous, next, latest, goTo };
}
