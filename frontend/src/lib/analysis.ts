import { Chess } from "chess.js";
import { scoreToCp, type Score, type StockfishEngine } from "./engine";


export type MoveQuality = "best" | "good" | "inaccuracy" | "mistake" | "blunder";
export type Classification = MoveQuality | "excellent" | "brilliant" | "great" | "miss";

export interface PositionEval {
  fen: string;
  score: Score; 
  bestMove: string | null; 
  bestSan: string | null;
  line: string[]; 
  legalMoves: number;
  onlyMoveGap?: number;
}

export interface MoveReview {
  ply: number; 
  san: string;
  uci: string;
  color: "w" | "b";
  quality: MoveQuality; 
  cpLoss: number; 
  bestSan: string | null; 
  classification: Classification; 
  scoreBefore: Score; 
  scoreAfter: Score;
  winLoss: number;
  accuracy: number; 
  bestLine: string[]; 
  sacrificed: number; 
  onlyMove: boolean;
}

export interface SideSummary {
  best: number;
  good: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  avgCpLoss: number;
}

export interface GameAnalysis {
  evals: PositionEval[]; 
  reviews: MoveReview[]; 
  summary: { w: SideSummary; b: SideSummary }; 
  classCounts: { w: Record<Classification, number>; b: Record<Classification, number> };
  accuracy: { w: number | null; b: number | null };
  players: { white: string; black: string };
  result: string | null;
}

export interface AnalysisOptions {
  movetime?: number; 
  pvLength?: number; 
  detectOnlyMoves?: boolean; 
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

const MATE_CP = 10000;
const VARIATION_PLIES = 6;


export const winningChances = (cp: number) => 2 / (1 + Math.exp(-0.00368208 * cp)) - 1;
export const winPercent = (cp: number) => 50 + 50 * winningChances(cp);

const INACCURACY = 0.1;
const MISTAKE = 0.2;
const BLUNDER = 0.3;
const EXCELLENT_BELOW = 0.03;
const ONLY_MOVE_GAP = 0.2;

export function classify(cpBefore: number, cpAfter: number, color: "w" | "b", playedBest: boolean): { quality: MoveQuality; cpLoss: number } {
  const sign = color === "w" ? 1 : -1;
  const before = cpBefore * sign;
  const after = cpAfter * sign;
  const cpLoss = Math.max(0, before - after);
  if (playedBest) return { quality: "best", cpLoss };

  const drop = Math.max(0, winningChances(before) - winningChances(after));
  const quality: MoveQuality =
    drop >= BLUNDER ? "blunder" : drop >= MISTAKE ? "mistake" : drop >= INACCURACY ? "inaccuracy" : "good";
  return { quality, cpLoss };
}

export function moveAccuracy(cpBefore: number, cpAfter: number): number {
  const drop = Math.max(0, winPercent(cpBefore) - winPercent(cpAfter));
  const value = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669 + 1;
  return Math.min(100, Math.max(0, value));
}

export function gameAccuracy(values: number[]): number | null {
  if (values.length === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const harmonic = values.length / values.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
  return Math.round(((mean + harmonic) / 2) * 10) / 10;
}

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } as const;

function materialBalance(chess: Chess, color: "w" | "b"): number {
  let balance = 0;
  for (const row of chess.board()) {
    for (const square of row) {
      if (square) balance += (square.color === color ? 1 : -1) * VALUE[square.type];
    }
  }
  return balance;
}

export function sacrificeOf(fenBefore: string, san: string, replyLine: string[]): number {
  try {
    const chess = new Chess(fenBefore);
    const color = chess.turn();
    const base = materialBalance(chess, color);
    chess.move(san);
    for (const reply of replyLine.slice(0, 2)) chess.move(reply);
    return Math.max(0, base - materialBalance(chess, color));
  } catch {
    return 0; 
  }
}



export interface ClassifyInput {
  quality: MoveQuality;
  playedBest: boolean;
  winLoss: number;
  beforeCp: number; 
  afterCp: number;
  sacrificed: number;
  onlyMoveGap?: number;
  previousQuality: MoveQuality | null; 
  isRecapture: boolean;
  legalMoves: number;
}

// Rules, in order. Only the first that applies is used.
//  brilliant  a best or near-best move that gives up at least 3 points of material for good, in a position
//             that was not already clearly won (<= +3.00) and is not lost afterwards (>= -0.50).
//  great      the best move, where every alternative is at least 0.2 worse in winning chances (an "only move"),
//             and the move holds the position (>= -1.50). A plain recapture does not count.
//  miss       a move that gave back winning chances (inaccuracy or worse) right after the opponent's mistake
//             had left the mover clearly better (>= +1.50).
//  best, excellent (a good move losing < 0.03), good, inaccuracy, mistake, blunder: as before.
// "Book" is not produced: it needs an opening database.
export function classifyMove(i: ClassifyInput): Classification {
  const nearBest = i.playedBest || i.winLoss < EXCELLENT_BELOW;
  if (nearBest && i.legalMoves > 1 && i.sacrificed >= 3 && i.afterCp >= -50 && i.beforeCp <= 300) return "brilliant";
  if (i.playedBest && i.legalMoves > 1 && !i.isRecapture && (i.onlyMoveGap ?? 0) >= ONLY_MOVE_GAP && i.afterCp >= -150) return "great";
  if (
    (i.quality === "inaccuracy" || i.quality === "mistake" || i.quality === "blunder") &&
    (i.previousQuality === "mistake" || i.previousQuality === "blunder") &&
    i.beforeCp >= 150
  ) {
    return "miss";
  }
  if (i.playedBest) return "best";
  if (i.quality === "good") return i.winLoss < EXCELLENT_BELOW ? "excellent" : "good";
  return i.quality;
}



function variation(fen: string, pv: string[], plies: number): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, plies)) {
    try {
      out.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san);
    } catch {
      break;
    }
  }
  return out;
}

function terminalEval(chess: Chess): PositionEval | null {
  if (chess.isCheckmate()) {
    return { fen: chess.fen(), score: { cp: chess.turn() === "w" ? -MATE_CP : MATE_CP }, bestMove: null, bestSan: null, line: [], legalMoves: 0 };
  }
  if (chess.isGameOver()) {
    return { fen: chess.fen(), score: { cp: 0 }, bestMove: null, bestSan: null, line: [], legalMoves: 0 };
  }
  return null;
}

const emptySide = (): SideSummary => ({ best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, avgCpLoss: 0 });
const emptyCounts = (): Record<Classification, number> => ({
  brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0,
});

const readable = (value: string | null | undefined, fallback: string) => {
  const v = value?.trim();
  return v && v !== "?" ? v : fallback;
};

export function parseGame(pgn: string) {
  const loaded = new Chess();
  try {
    loaded.loadPgn(pgn);
  } catch {
    throw new Error("Could not read this game. Paste a valid PGN.");
  }
  const headers = loaded.header();
  return {
    start: headers.FEN ?? new Chess().fen(),
    moves: loaded.history({ verbose: true }),
    players: { white: readable(headers.White, "White"), black: readable(headers.Black, "Black") },
    result: readable(headers.Result, "") || null,
  };
}

const abortError = () => new DOMException("Analysis cancelled", "AbortError");

export async function analyseGame(engine: StockfishEngine, pgn: string, options: AnalysisOptions = {}): Promise<GameAnalysis> {
  const { movetime = 300, signal, onProgress, detectOnlyMoves = true } = options;
  const { start, moves, players, result } = parseGame(pgn);
  if (moves.length === 0) throw new Error("This game has no moves to analyse.");

  const played = moves.map((m) => m.from + m.to + (m.promotion ?? ""));
  const fens = [start];
  const replay = new Chess(start);
  for (const move of moves) {
    replay.move(move);
    fens.push(replay.fen());
  }

  const evals: PositionEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) throw abortError();
    onProgress?.(i, fens.length);

    const chess = new Chess(fens[i]);
    const terminal = terminalEval(chess);
    if (terminal) {
      evals.push(terminal);
      continue;
    }

    const search = await engine.search({ fen: fens[i], movetime });
    if (search.cancelled || signal?.aborted) throw abortError();
    const top = search.lines[0];
    if (!top) throw new Error("The engine did not return an evaluation.");

    const legalMoves = chess.moves().length;
    let onlyMoveGap: number | undefined;

  
    if (detectOnlyMoves && i < moves.length && legalMoves > 1 && search.bestmove === played[i]) {
      const second = await engine.search({ fen: fens[i], movetime, multipv: 2 });
      if (second.cancelled || signal?.aborted) throw abortError();
      const [first, runnerUp] = second.lines;
      if (first && runnerUp && first.pv[0] === played[i]) {
        const sign = chess.turn() === "w" ? 1 : -1;
        onlyMoveGap = Math.max(0, winningChances(scoreToCp(first.score) * sign) - winningChances(scoreToCp(runnerUp.score) * sign));
      }
    }

    const line = variation(fens[i], top.pv, options.pvLength ?? VARIATION_PLIES);
    evals.push({ fen: fens[i], score: top.score, bestMove: search.bestmove, bestSan: line[0] ?? null, line, legalMoves, onlyMoveGap });
  }
  onProgress?.(fens.length, fens.length);

  const reviews: MoveReview[] = [];
  moves.forEach((move, i) => {
    const before = evals[i];
    const after = evals[i + 1];
    const sign = move.color === "w" ? 1 : -1;
    const beforeCp = scoreToCp(before.score) * sign;
    const afterCp = scoreToCp(after.score) * sign;
    const playedBest = before.bestMove === played[i];
    const { quality, cpLoss } = classify(scoreToCp(before.score), scoreToCp(after.score), move.color, playedBest);
    const winLoss = Math.max(0, winningChances(beforeCp) - winningChances(afterCp));
    const sacrificed = sacrificeOf(before.fen, move.san, after.line);
    const previous = moves[i - 1];

    const classification = classifyMove({
      quality,
      playedBest,
      winLoss,
      beforeCp,
      afterCp,
      sacrificed,
      onlyMoveGap: before.onlyMoveGap,
      previousQuality: reviews[i - 1]?.quality ?? null,
      isRecapture: !!move.captured && previous?.to === move.to,
      legalMoves: before.legalMoves,
    });

    reviews.push({
      ply: i + 1,
      san: move.san,
      uci: played[i],
      color: move.color,
      quality,
      cpLoss,
      bestSan: before.bestSan,
      classification,
      scoreBefore: before.score,
      scoreAfter: after.score,
      winLoss,
      accuracy: moveAccuracy(beforeCp, afterCp),
      bestLine: before.line,
      sacrificed: classification === "brilliant" ? sacrificed : 0,
      onlyMove: classification === "great",
    });
  });

  const summary = { w: emptySide(), b: emptySide() };
  const classCounts = { w: emptyCounts(), b: emptyCounts() };
  const counts = { w: 0, b: 0 };
  const accuracies: { w: number[]; b: number[] } = { w: [], b: [] };
  for (const r of reviews) {
    summary[r.color][r.quality] += 1;
    summary[r.color].avgCpLoss += r.cpLoss;
    classCounts[r.color][r.classification] += 1;
    accuracies[r.color].push(r.accuracy);
    counts[r.color] += 1;
  }
  for (const c of ["w", "b"] as const) {
    summary[c].avgCpLoss = counts[c] ? Math.round(summary[c].avgCpLoss / counts[c]) : 0;
  }

  return {
    evals,
    reviews,
    summary,
    classCounts,
    accuracy: { w: gameAccuracy(accuracies.w), b: gameAccuracy(accuracies.b) },
    players,
    result,
  };
}
