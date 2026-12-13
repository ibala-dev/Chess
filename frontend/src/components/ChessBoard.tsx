import { type PieceSymbol, type Square, type Color, type Move, Chess } from "chess.js";
import { useState } from "react";

const PIECES: Record<PieceSymbol, string> = {
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟\uFE0E",
};

export const ChessBoard = ({ board, socket, myColor,fen }: {
  board: ({ square: Square; type: PieceSymbol; color: Color } | null)[][];
  socket: WebSocket;
  myColor: string;
  fen:string
}) => {
  const [from, setFrom] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const sendMove = (move: { from: Square; to: Square; promotion?: PieceSymbol }) => {
    socket.send(JSON.stringify({ type: "move", payload: move }));
  };

  const handleClick = (target: Square, pieceColor?: Color) => {
    setPromotion(null);

    if (pieceColor === myColor) {
      setFrom(target);
      return;
    }
    if (!from) return;

    const piece = board.flat().find((sq) => sq?.square === from);
    const startRank = myColor === "w" ? "7" : "2";
    const lastRank = myColor === "w" ? "8" : "1";
    const fileGap = Math.abs(from.charCodeAt(0) - target.charCodeAt(0));

    if (
      piece?.type === "p" &&
      from.endsWith(startRank) &&
      target.endsWith(lastRank) &&
      fileGap <= 1
    ) {
      setPromotion({ from, to: target });
    } else {
      sendMove({ from, to: target });
    }
    setFrom(null);
  };

  const order = [0, 1, 2, 3, 4, 5, 6, 7];
  if (myColor === "b") order.reverse();
    const targets: string[] = from
  ? new Chess(fen).moves({ square: from, verbose: true }).map((m: Move) => m.to)
  : [];
  return (
    <div className="@container mx-auto w-full max-w-[80vh]">
      <div className="grid grid-cols-8 overflow-hidden rounded select-none">
        {order.map((i, row) =>
          order.map((j, col) => {
            const square = board[i][j];
            const dark = (i + j) % 2 === 1;
            const name = `${"abcdefgh"[j]}${8 - i}` as Square;

            return (
              <div
                key={name}
                onClick={() => handleClick(name, square?.color)}
                className={`relative flex aspect-square items-center justify-center cursor-pointer ${
                  dark ? "bg-[#739552] text-[#ebecd0]" : "bg-[#ebecd0] text-[#739552]"
                } ${from === name ? "ring-4 ring-inset ring-yellow-300" : ""}`}
              >
                {square && (
                  <span
                    className={`text-[9cqw] leading-none ${
                      square.color === "w"
                        ? "text-white [text-shadow:0_0_2px_#000,0_0_2px_#000]"
                        : "text-[#38352f] [text-shadow:0_0_1px_#ddd]"
                    }`}
                  >
                    {PIECES[square.type]}
                  </span>
                )}
                {targets.includes(name) && (
  <span className="pointer-events-none absolute h-1/4 w-1/4 rounded-full bg-black/25" />
)}
                {col === 0 && (
                  <span className="absolute left-1 top-0.5 text-[2cqw] font-bold">
                    {8 - i}
                  </span>
                )}
                {row === 7 && (
                  <span className="absolute bottom-0.5 right-1 text-[2cqw] font-bold">
                    {"abcdefgh"[j]}
                  </span>
                )}
                
              </div>
            );
          })
        )}
      </div>

      {promotion && (
        <div className="mt-3 flex items-center justify-center gap-2">
          {(["q", "r", "b", "n"] as const).map((p) => (
            <button
              key={p}
              className="h-14 w-14 rounded bg-[#CEAE82] text-4xl cursor-pointer"
              style={{ color: myColor === "w" ? "#fff" : "#38352f" }}
              onClick={() => {
                sendMove({ ...promotion, promotion: p });
                setPromotion(null);
              }}
            >
              {PIECES[p]}
            </button>
          ))}
          <button className="text-white cursor-pointer" onClick={() => setPromotion(null)}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};