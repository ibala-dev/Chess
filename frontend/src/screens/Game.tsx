import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/ChessBoard";
import { Button } from "../components/Button";
import { useSocket } from "../hooks/useSocket";

export const INIT_GAME = "init-game";
export const MOVE = "move";
export const GAME_OVER = "game-over";

export function Game() {
  const socket = useSocket();
  const chessRef = useRef(new Chess());
  const [board, setBoard] = useState(chessRef.current.board());
  const [color, setColor] = useState("");
  const [last, setLast] = useState("nothing yet");

  useEffect(() => {
    if (!socket) return;

    socket.onmessage = (event) => {
      setLast(event.data);
      const message = JSON.parse(event.data);
      const type = message.type.toLowerCase().replace("_", "-");
      const data = message.payload ?? message.payLoad;

      if (type === INIT_GAME) {
        chessRef.current = new Chess();
        setBoard(chessRef.current.board());
        setColor(data.color);
      }
      if (type === MOVE) {
        chessRef.current.move(data);
        setBoard(chessRef.current.board());
      }
    };

    return () => {
      socket.onmessage = null;
    };
  }, [socket]);

  if (!socket) return <div>Connecting</div>;

  return (
    <div className="justify-center flex mr-25">
      <div className="pt-8 max-w-5xl w-full">
        <div className="grid grid-cols-6 gap-4 w-full">
          <div className="col-span-4 w-full">
            <ChessBoard board={board} socket={socket} myColor={color.charAt(0)} />
          </div>
          <div className="col-span-2 w-full m-auto pl-20 text-white">
            {color ? (
              <div className="text-2xl">You are {color}</div>
            ) : (
              <Button onClick={() => socket.send(JSON.stringify({ type: INIT_GAME }))}>
                Play
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}