import type { Classification } from "../../lib/analysis";

export interface ClassInfo {
  label: string;
  plural: string;
  symbol: string;
  color: string;
  ink: string; 
  notable: boolean; 
}


export const CLASS_INFO: Record<Classification, ClassInfo> = {
  brilliant: { label: "Brilliant", plural: "Brilliant moves", symbol: "!!", color: "#1baca6", ink: "#ffffff", notable: true },
  great: { label: "Great", plural: "Great moves", symbol: "!", color: "#5c8bb0", ink: "#ffffff", notable: true },
  best: { label: "Best", plural: "Best moves", symbol: "★", color: "#01c353", ink: "#07130c", notable: false },
  excellent: { label: "Excellent", plural: "Excellent moves", symbol: "✓", color: "#8fd14f", ink: "#10210a", notable: false },
  good: { label: "Good", plural: "Good moves", symbol: "•", color: "#7aa88f", ink: "#0d1a13", notable: false },
  inaccuracy: { label: "Inaccuracy", plural: "Inaccuracies", symbol: "?!", color: "#f5c542", ink: "#2b2000", notable: true },
  mistake: { label: "Mistake", plural: "Mistakes", symbol: "?", color: "#f08a24", ink: "#2b1400", notable: true },
  miss: { label: "Miss", plural: "Misses", symbol: "✕", color: "#b57edc", ink: "#ffffff", notable: true },
  blunder: { label: "Blunder", plural: "Blunders", symbol: "??", color: "#e5484d", ink: "#ffffff", notable: true },
};

export const CLASS_ORDER: Classification[] = ["brilliant", "great", "best", "excellent", "good", "inaccuracy", "mistake", "miss", "blunder"];

export function ClassIcon({ cls, size = 20 }: { cls: Classification; size?: number }) {
  const info = CLASS_INFO[cls];
  return (
    <span
      className="rv-icon"
      aria-hidden="true"
      style={{ width: size, height: size, background: info.color, color: info.ink, fontSize: Math.round(size * 0.5) }}
    >
      {info.symbol}
    </span>
  );
}
