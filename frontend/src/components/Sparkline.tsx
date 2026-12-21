export function Sparkline({ values }: { values: number[] }) {
  const w = 300;
  const h = 60;
const pts = values.length >= 2 ? values : [values[0] ?? 1000, values[0] ?? 1000];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = h - 6 - ((v - min) / span) * (h - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = coords[coords.length - 1].split(",");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="spark">
      <polygon points={`0,${h} ${coords.join(" ")} ${w},${h}`} className="spark-area" />
      <polyline points={coords.join(" ")} className="spark-line" />
      <circle cx={last[0]} cy={last[1]} r="3.5" className="spark-dot" />
    </svg>
  );
}