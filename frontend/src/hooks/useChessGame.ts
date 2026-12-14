import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { GAME_OVER, INIT_GAME, MOVE, RESIGN } from "../messages";

export function useChessGame(socket: WebSocket | null) {
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(() => new Chess().fen());
  const [history, setHistory] = useState<string[]>([]);
  const [color, setColor] = useState("");
  const [winner, setWinner] = useState<string | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const sync = () => {
    setFen(chessRef.current.fen());
    setHistory(chessRef.current.history());
  };

  const reset = () => {
    chessRef.current = new Chess();
    sync();
    setWinner(null);
  };

  useEffect(() => {
    if (!socket) return;
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const type = message.type.toLowerCase().replace("_", "-");
      const data = message.payload ?? message.payLoad;

      if (type === INIT_GAME) {
        reset();
        setColor(data.color);
        setIsWaiting(false);
        setLastMove(null);
      }
      if (type === MOVE) {
        chessRef.current.move(data);
        setLastMove(message.payload);
        sync();
      }
      if (type === GAME_OVER) setWinner(data.winner);
    };
    return () => {
      socket.onmessage = null;
    };
  }, [socket]);

  const send = (type: string) => {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type }));
    return true;
  };

  const play = () => {
    if (!isWaiting && send(INIT_GAME)) setIsWaiting(true);
  };

  const newGame = () => {
    if (!send(INIT_GAME)) return;
    reset();
    setColor("");
    setIsWaiting(true);
  };

  const position = new Chess(fen);

  return {
    fen,
    board: position.board(),
    turn: position.turn(),
    history,
    color,
    winner,
    isWaiting,
    play,
    newGame,
    resign: () => send(RESIGN),
    lastMove
  };
}