import { Chess } from "chess.js";

const GLYPH: Record<string, string> = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};

export function MiniBoard({ fen }: { fen: string }) {
  const rows = new Chess(fen).board();
  return (
    <div className="mini-board">
      {rows.map((row, r) =>
        row.map((sq, c) => (
          <div key={`${r}-${c}`} className={`mini-sq ${(r + c) % 2 ? "dark" : "light"}`}>
            {sq ? (
              <span className={sq.color === "w" ? "mini-w" : "mini-b"}>
                {GLYPH[sq.color + sq.type]}
              </span>
            ) : null}
          </div>
        ))
      )}
    </div>
  );
}