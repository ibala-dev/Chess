import { formatScore, scoreToCp, type Score } from "./engine";
import type { MoveReview, PositionEval } from "./analysis";

export interface Explanation {
  headline: string;
  facts: string[];
}

const MATE_CP = 10000;

// mate distance for the side that is being mated or is mating, if the score is a forced mate
const mateFor = (score: Score, color: "w" | "b") => {
  if (!("mate" in score)) return null;
  const forMover = color === "w" ? score.mate : -score.mate;
  return forMover; // > 0: the mover mates, < 0: the mover is mated
};

// Short, factual sentences about one move. Everything comes from the engine's numbers.
export function explainMove(r: MoveReview, before: PositionEval): Explanation {
  const gapPct = Math.round((before.onlyMoveGap ?? 0) * 50);
  const sign = r.color === "w" ? 1 : -1;
  const side = r.color === "w" ? "White" : "Black";
  const beforeMover = scoreToCp(r.scoreBefore) * sign;
  const afterMover = scoreToCp(r.scoreAfter) * sign;
  const pct = Math.round(r.winLoss * 50); // winning chances, in percentage points
  const facts: string[] = [];

  switch (r.classification) {
    case "brilliant":
      facts.push(`${r.san} gives up about ${r.sacrificed} points of material, yet the engine still rates the position ${formatScore(r.scoreAfter)}.`);
      break;
    case "great":
      facts.push(`${r.san} is the only move that holds the position here. The next best alternative loses about ${gapPct}% of ${side}'s winning chances.`);
      break;
    case "best":
      facts.push(`${r.san} is the engine's first choice.`);
      break;
    case "excellent":
      facts.push(`${r.san} is almost as good as the engine's first choice${r.bestSan ? ` (${r.bestSan})` : ""}.`);
      break;
    case "good":
      facts.push(`${r.san} is a sound move${r.bestSan && r.bestSan !== r.san ? `, though ${r.bestSan} was slightly stronger` : ""}.`);
      break;
    case "miss":
      facts.push(`The last move left ${side} clearly better (${formatScore({ cp: beforeMover })} for ${side}), and ${r.san} gave part of that advantage back.`);
      break;
    default:
      facts.push(`${r.san} costs ${side} about ${pct}% of the winning chances${r.bestSan && r.bestSan !== r.san ? `. ${r.bestSan} was better` : ""}.`);
  }

  const before_ = mateFor(r.scoreBefore, r.color);
  const after_ = mateFor(r.scoreAfter, r.color);
  if (after_ !== null && after_ < 0 && !(before_ !== null && before_ < 0)) {
    facts.push(`This allows a forced checkmate in ${Math.abs(after_)}.`);
  } else if (before_ !== null && before_ > 0 && !(after_ !== null && after_ > 0)) {
    facts.push(`${side} had a forced mate in ${before_} and this move lets it slip.`);
  } else if (beforeMover >= 100 && afterMover <= -100 && Math.abs(afterMover) < MATE_CP - 100) {
    facts.push(`The position turns from better for ${side} to worse.`);
  }

  facts.push(`Evaluation (White's view): ${formatScore(r.scoreBefore)} before, ${formatScore(r.scoreAfter)} after.`);
  if (r.cpLoss > 0) facts.push(`Centipawn loss: ${r.cpLoss}.`);
  if (r.classification !== "best" && r.classification !== "brilliant" && r.classification !== "great" && before.bestSan && before.bestSan !== r.san) {
    facts.push(before.line.length > 1 ? `Engine's line: ${before.line.join(" ")}.` : `Best move: ${before.bestSan}.`);
  }
  return { headline: r.san, facts };
}
