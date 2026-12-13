import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/ChessBoard";
import { Button } from "../components/Button";
import { useSocket } from "../hooks/useSocket";

export const INIT_GAME = "init-game";
export const MOVE = "move";
export const GAME_OVER = "game-over";
export const RESIGN = "resign";

export function Game() {
  
  const socket = useSocket();
  const chessRef = useRef(new Chess());
  const [board, setBoard] = useState(chessRef.current.board());
  const [isClicked, setIsClicked] = useState(false);
  const [color, setColor] = useState("");
  const [winner, setWinner] = useState<string | null>(null);
  const [turn, setTurn] = useState<"w" | "b">("w");
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => {
    if (!socket) return;

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const type = message.type.toLowerCase().replace("_", "-");
      const data = message.payload ?? message.payLoad;

      if (type === INIT_GAME) {
        chessRef.current = new Chess();
        setHistory([])
        setBoard(chessRef.current.board());
        setColor(data.color);
        setWinner(null);
        setIsClicked(false);
      }
      if (type === MOVE) {
        chessRef.current.move(data);
        setBoard(chessRef.current.board());
        setTurn(chessRef.current.turn())
        setHistory(chessRef.current.history())
      }
       if (type === GAME_OVER) {
      setWinner(data.winner);
  }
    };

    return () => {
      socket.onmessage = null;
    };
  }, [socket]);
const handleResign = () => {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(
    JSON.stringify({
      type: RESIGN,
    })
  );
};
const handlePlay = () => {
  if (isClicked || !socket || socket.readyState !== WebSocket.OPEN) return;

  socket.send(JSON.stringify({ type: INIT_GAME }));
  setIsClicked(true);
};
const newGame = () => {
  chessRef.current = new Chess();
  setBoard(chessRef.current.board());
  setColor("");
  setWinner("");
  socket?.send(JSON.stringify({ type: INIT_GAME }));
};
  if (!socket) return <div>Connecting</div>;

  return (
    <div className="flex justify-center px-2 lg:px-6 flex-col">
      <div className="pt-4 lg:pt-8 max-w-5xl w-full">
        <div className="grid grid-cols-1 lg:grid-cols-6 gap-4 w-full">
          <div className="lg:col-span-4 w-full"><div className="col-span-4 w-full">
        <div className="lg:col-span-4 w-full">
  {winner && (
    <div className="mb-3 rounded-2xl bg-[#CEAE82] p-4 text-center text-2xl text-white">
      {winner === "draw"
        ? "Game over: Draw"
        : `Game over: ${winner} wins ${winner === color ? "🎉" : ""}`}
<div>
    <button
      className="mt-3 rounded-xl bg-[#2f2e2b] px-6 py-2 cursor-pointer"
      onClick={newGame}
    >
      New Game
    </button>
  </div>

</div>


  )}

  {color && !winner && (
    <div
      className={`mb-3 rounded-2xl p-3 text-center text-xl text-white ${
        turn === color.charAt(0) ? "bg-[#739552]" : "bg-neutral-700"
      }`}
    >
      {turn === color.charAt(0) ? "Your turn" : "Opponent's turn"} (
      {turn === "w" ? "White" : "Black"})
    </div>
  )}

  <ChessBoard board={board} socket={socket} myColor={color.charAt(0)} fen={chessRef.current.fen()}/>
</div>
</div>
           
          </div>
          <div className="lg:col-span-2 w-full flex flex-col items-center justify-center lg:pl-8 text-white ">
            {color ? (
              <div className="text-2xl font-bold">Move History</div>
            ) : (
              <Button onClick={handlePlay}> 
                {isClicked ? "Waiting for opponent..." : "Play"}
            </Button>
            )}

                <button className="text-white bg-[#CEAE82] w-full max-w-100 h-15 rounded-2xl mt-5"
  onClick={handleResign}
  >
    Resign
            </button>
            </div>
            <div className="mt-4 max-h-80 overflow-y-auto ">
    {history.map((move, index) => (
      <div key={index}>
        {index % 2 === 0 ? "White" : "Black"}: {move}
      </div>
    ))}
</div>
          </div>
        </div>
      </div>
  );
}