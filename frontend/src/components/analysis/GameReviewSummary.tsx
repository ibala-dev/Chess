import type { Classification, GameAnalysis } from "../../lib/analysis";
import { CLASS_INFO, CLASS_ORDER, ClassIcon } from "./MoveClassification";

const ALWAYS: Classification[] = ["best", "excellent", "good", "inaccuracy", "mistake", "blunder"];

export function GameReviewSummary({ analysis }: { analysis: GameAnalysis }) {
  const { players, accuracy, classCounts, summary, reviews } = analysis;
  const rows = CLASS_ORDER.filter((c) => ALWAYS.includes(c) || classCounts.w[c] + classCounts.b[c] > 0);
  const shown = (value: number | null) => (value === null ? "—" : value.toFixed(1));

  return (
    <section className="rv-card" aria-label="Game review">
      <h2 className="rv-h">Game review</h2>
      <p className="rv-muted">{Math.ceil(reviews.length / 2)} moves</p>

      <div className="rv-acc">
        <div>
          <p className="rv-acc-name">{players.white}</p>
          <p className="rv-acc-value white" aria-label={`White accuracy ${shown(accuracy.w)}`}>{shown(accuracy.w)}</p>
        </div>
        <div>
          <p className="rv-acc-name">{players.black}</p>
          <p className="rv-acc-value black" aria-label={`Black accuracy ${shown(accuracy.b)}`}>{shown(accuracy.b)}</p>
        </div>
      </div>
      <p className="rv-foot">Accuracy is estimated from the engine's evaluations, using the Lichess formula (without its volatility weighting).</p>

      <table className="rv-table">
        <thead>
          <tr><th scope="col"><span className="rv-sr">Type</span></th><th scope="col">White</th><th scope="col">Black</th></tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c}>
              <td><ClassIcon cls={c} size={18} /><span>{CLASS_INFO[c].plural}</span></td>
              <td>{classCounts.w[c]}</td>
              <td>{classCounts.b[c]}</td>
            </tr>
          ))}
          <tr>
            <td><span className="rv-gap" /><span>Average loss (cp)</span></td>
            <td>{summary.w.avgCpLoss}</td>
            <td>{summary.b.avgCpLoss}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
