import { ChessBoard } from "../components/ChessBoard";
import { useSocket } from "../hooks/useSocket";
import { Button } from "../components/Button";
import { useEffect, useState } from "react";
import {Chess} from "chess.js"
export const INIT_GAME = "init-game";
export const MOVE = "move";
export const GAME_OVER = "game-over";

export function Game() {
<<<<<<< HEAD
  const [chess] = useState(() => new Chess());
  const [board, setBoard] = useState(chess.board())
  const handlePlay = () => {
    chess.reset();
    setBoard(chess.board());
  };
=======
  const socket = useSocket();
  const [chess, setchess] = useState(new Chess());
  const [board, setboard] = useState(chess.board());
  useEffect(() => {
    if (!socket) return;

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log(message);

      switch (message.type) {
        case INIT_GAME: {
          console.log(" Game initialized");
          const newChess = new Chess();
          setchess(newChess)
          setboard(newChess.board())
          break;
        }
        case MOVE: {
          console.log(event.data);
          const move = message.payLoad;
          chess.move(move)
          setboard(chess.board())
          break;
        }
        case GAME_OVER: {
          console.log(event.data);
          break;
        }
      }
    };

    return () => {
      socket.onmessage = null;
    }
  }, [socket]);

  if (!socket) return <div>Connecting</div>;
>>>>>>> d834681 (updated.tsx)

  return (
    <div className="justify-center flex mr-25 ">
      <div className="pt-8 max-w-5xl w-full">
        <div className="grid grid-cols-6 gap-4 w-full">
          <div className="col-span-4 w-full">
            <ChessBoard board={board} socket={socket} />
          </div>

          <div className="col-span-2 w-full flex m-auto pl-20">
            <Button
              onClick={() => {
                socket.send(
                  JSON.stringify({
                    type: INIT_GAME,
                  })
                );
              }}
            >
              Play
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}