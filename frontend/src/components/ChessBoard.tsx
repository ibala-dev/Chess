  import type { PieceSymbol, Square, Color } from "chess.js";
  import { useState } from "react";

  const PIECES: Record<PieceSymbol, string> = {
    k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟\uFE0E",
  };

  export const ChessBoard = ({ board, socket, myColor }: {
    board: ({ square: Square; type: PieceSymbol; color: Color } | null)[][];
    socket: WebSocket;
    myColor: string;
  }) => {
    const [from, setFrom] = useState<Square | null>(null);

    const handleClick = (target: Square, pieceColor?: Color) => {
      if (pieceColor === myColor) {
        setFrom(target);
        return;
      }
      if (!from) return;

      socket.send(JSON.stringify({ type: "move", payload: { from, to: target } }));
      setFrom(null);
    };

    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    if (myColor === "b") order.reverse();

    return (
      <div className="@container w-full max-w-[80vh]">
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
      </div>
    );
  };