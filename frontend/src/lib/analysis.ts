import { Chess } from "chess.js";
import { scoreToCp, type Score, type StockfishEngine } from "./engine";

export type MoveQuality = "best" | "good" | "inaccuracy" | "mistake" | "blunder";

export interface PositionEval {
  fen: string;
  score: Score; 
  bestMove: string | null; 
  bestSan: string | null;
  line: string[]; 
}

export interface MoveReview {
  ply: number; 
  san: string;
  uci: string;
  color: "w" | "b";
  quality: MoveQuality;
  cpLoss: number; 
  bestSan: string | null; 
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
}

export interface AnalysisOptions {
  movetime?: number; 
  pvLength?: number; 
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

const MATE_CP = 10000;
const VARIATION_PLIES = 6;

// Expected result for the player, from -1 (lost) to +1 (won). Same curve Lichess publishes.
const winningChances = (cp: number) => 2 / (1 + Math.exp(-0.00368208 * cp)) - 1;

export function classify(cpBefore: number, cpAfter: number, color: "w" | "b", playedBest: boolean): { quality: MoveQuality; cpLoss: number } {
  const sign = color === "w" ? 1 : -1;
  const before = cpBefore * sign;
  const after = cpAfter * sign;
  const cpLoss = Math.max(0, before - after);
  if (playedBest) return { quality: "best", cpLoss };

  const drop = Math.max(0, winningChances(before) - winningChances(after));
  const quality: MoveQuality =
    drop >= 0.3 ? "blunder" : drop >= 0.2 ? "mistake" : drop >= 0.1 ? "inaccuracy" : "good";
  return { quality, cpLoss };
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
    return { fen: chess.fen(), score: { cp: chess.turn() === "w" ? -MATE_CP : MATE_CP }, bestMove: null, bestSan: null, line: [] };
  }
  if (chess.isGameOver()) {
    return { fen: chess.fen(), score: { cp: 0 }, bestMove: null, bestSan: null, line: [] };
  }
  return null;
}

const emptySide = (): SideSummary => ({ best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, avgCpLoss: 0 });


export function parseGame(pgn: string) {
  const loaded = new Chess();
  try {
    loaded.loadPgn(pgn);
  } catch {
    throw new Error("Could not read this game. Paste a valid PGN.");
  }
  const start = loaded.header().FEN ?? new Chess().fen();
  return { start, moves: loaded.history({ verbose: true }) };
}

export async function analyseGame(engine: StockfishEngine, pgn: string, options: AnalysisOptions = {}): Promise<GameAnalysis> {
  const { movetime = 300, signal, onProgress } = options;
  const { start, moves } = parseGame(pgn);
  if (moves.length === 0) throw new Error("This game has no moves to analyse.");

  const fens = [start];
  const replay = new Chess(start);
  for (const move of moves) {
    replay.move(move);
    fens.push(replay.fen());
  }

  const evals: PositionEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) throw new DOMException("Analysis cancelled", "AbortError");
    onProgress?.(i, fens.length);

    const chess = new Chess(fens[i]);
    const terminal = terminalEval(chess);
    if (terminal) {
      evals.push(terminal);
      continue;
    }

    const result = await engine.search({ fen: fens[i], movetime });
    if (result.cancelled || signal?.aborted) throw new DOMException("Analysis cancelled", "AbortError");
    const top = result.lines[0];
    if (!top) throw new Error("The engine did not return an evaluation.");

    const line = variation(fens[i], top.pv, options.pvLength ?? VARIATION_PLIES);
    evals.push({
      fen: fens[i],
      score: top.score,
      bestMove: result.bestmove,
      bestSan: line[0] ?? null,
      line,
    });
  }
  onProgress?.(fens.length, fens.length);

  const reviews: MoveReview[] = moves.map((move, i) => {
    const uci = move.from + move.to + (move.promotion ?? "");
    const before = evals[i];
    const after = evals[i + 1];
    const { quality, cpLoss } = classify(scoreToCp(before.score), scoreToCp(after.score), move.color, before.bestMove === uci);
    return { ply: i + 1, san: move.san, uci, color: move.color, quality, cpLoss, bestSan: before.bestSan };
  });

  const summary = { w: emptySide(), b: emptySide() };
  const counts = { w: 0, b: 0 };
  for (const r of reviews) {
    summary[r.color][r.quality] += 1;
    summary[r.color].avgCpLoss += r.cpLoss;
    counts[r.color] += 1;
  }
  for (const c of ["w", "b"] as const) {
    summary[c].avgCpLoss = counts[c] ? Math.round(summary[c].avgCpLoss / counts[c]) : 0;
  }

  return { evals, reviews, summary };
}
