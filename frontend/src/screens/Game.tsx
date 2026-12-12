import { useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/ChessBoard";
import { Button } from "../components/Button";

export function Game() {
  const [chess] = useState(() => new Chess());
  const [board, setBoard] = useState(chess.board());

  // Resets the board. Put your own game start code here.
  const handlePlay = () => {
    chess.reset();
    setBoard(chess.board());
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 p-6 md:flex-row md:items-start md:justify-center">
      <div className="flex w-full flex-1 justify-center">
        <ChessBoard board={board} />
      </div>
      <aside className="flex w-full justify-center rounded-lg bg-[#262522] p-5 md:w-80">
        <Button onClick={handlePlay}>Play</Button>
      </aside>
    </div>
  );
}
