import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";

// Standard values. The king is never counted.
export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const DISPLAY_ORDER: PieceSymbol[] = ["p", "n", "b", "r", "q"];
export type Board = ReturnType<Chess["board"]>;

export interface PositionView {
  ply: number; // how many moves have been played in this position
  fen: string;
  board: Board;
  lastMove: { from: Square; to: Square; san: string } | null;
  capturedByWhite: PieceSymbol[]; // black pieces White has taken, cheapest first
  capturedByBlack: PieceSymbol[]; // white pieces Black has taken
  whiteMaterial: number; // value of the White pieces on the board
  blackMaterial: number;
  advantage: number; // White minus Black: positive means White is ahead
}

export function materialOf(board: Board, color: "w" | "b"): number {
  let total = 0;
  for (const row of board) {
    for (const square of row) {
      if (square && square.color === color) total += PIECE_VALUE[square.type];
    }
  }
  return total;
}

const byValue = (a: PieceSymbol, b: PieceSymbol) => DISPLAY_ORDER.indexOf(a) - DISPLAY_ORDER.indexOf(b);

// Rebuilds the position after `ply` moves from the list of moves in SAN, the way chess.js reports them.
//
// - Captured pieces come from chess.js's own move records, so en passant (the captured pawn is not on the
//   destination square) is counted correctly.
// - The advantage is the value of the pieces actually on the board, not a count of captures. A promotion
//   therefore counts (a pawn that becomes a queen adds 8), and a captured promoted piece is worth what it had become.
export function viewAt(moves: readonly string[], ply: number): PositionView {
  const chess = new Chess();
  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];
  const target = Math.max(0, Math.min(ply, moves.length));

  let last: Move | null = null;
  let applied = 0;
  for (; applied < target; applied++) {
    let move: Move;
    try {
      move = chess.move(moves[applied]);
    } catch {
      break; // a move that cannot be read ends the replay instead of breaking the page
    }
    if (move.captured) (move.color === "w" ? capturedByWhite : capturedByBlack).push(move.captured);
    last = move;
  }

  capturedByWhite.sort(byValue);
  capturedByBlack.sort(byValue);
  const board = chess.board();
  const whiteMaterial = materialOf(board, "w");
  const blackMaterial = materialOf(board, "b");

  return {
    ply: applied,
    fen: chess.fen(),
    board,
    lastMove: last ? { from: last.from, to: last.to, san: last.san } : null,
    capturedByWhite,
    capturedByBlack,
    whiteMaterial,
    blackMaterial,
    advantage: whiteMaterial - blackMaterial,
  };
}
