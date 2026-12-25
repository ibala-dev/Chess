  import { type PieceSymbol, type Square, type Color, type Move, Chess } from "chess.js";
  import { useState } from "react";
  import { PIECES } from "./pieces";
  import { PromotionPicker } from "./PromotionPicker";
export const ChessBoard = ({
  board,
  onMove: sendMove,
  myColor,
  fen,
  lastMove,
  hint = null,
  readOnly = false
}: {
    board: ({ square: Square; type: PieceSymbol; color: Color } | null)[][];
    onMove: (move: { from: Square; to: Square; promotion?: PieceSymbol }) => void;
    myColor: string;
    fen: string;
    lastMove: { from: string; to: string } | null;
    hint?: { from: string; to: string } | null; 
    readOnly?: boolean; 
  }) => {
      const [from, setFrom] = useState<Square | null>(null);
      const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null)
      const handleClick = (target: Square, pieceColor?: Color) => {
        if (readOnly) return;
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
      const position = new Chess(fen);
      const checkedKing = position.inCheck()
        ? board.flat().find((sq) => sq?.type === "k" && sq.color === position.turn())?.square
        : null;

      return (
        <div className="@container w-full">
          <div className="grid grid-cols-8 overflow-hidden rounded select-none">
            {order.map((i, row) =>
              order.map((j, col) => {
                const square = board[i][j];
                const dark = (i + j) % 2 === 1;
                const name = `${"abcdefgh"[j]}${8 - i}` as Square;
                const isCheck = name === checkedKing;
                const isLast = lastMove?.from === name || lastMove?.to === name;
                const isHint = hint?.from === name || hint?.to === name;
                return (
                  <div
                    key={name}
                    onClick={() => handleClick(name, square?.color)}
                    className={`relative flex aspect-square items-center justify-center ${readOnly ? "" : "cursor-pointer"} ${
                      isCheck
                        ? "bg-red-500 text-white"
                        : isLast
                        ? "bg-[#01C353] text-[#285858]"
                        : dark
                        ? "bg-[#285858] text-[#CFF5E4]"
                        : "bg-[#CFF5E4] text-[#285858]"
                    } ${from === name ? "ring-4 ring-inset ring-[#0ADFED]" : isHint ? "ring-4 ring-inset ring-[#FFD23F]" : ""}`}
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
            <PromotionPicker
              color={myColor}
              onPick={(piece) => {
                sendMove({ ...promotion, promotion: piece });
                setPromotion(null);
              }}
              onCancel={() => setPromotion(null)}
            />
          )}
        </div>
      );
    };
