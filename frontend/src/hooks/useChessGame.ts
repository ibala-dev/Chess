import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { GAME_OVER, MOVE, RESIGN } from "../messages";

export type RatingInfo = { rating: number; oldRating: number; change: number };

export function useChessGame(socket: WebSocket | null) {
  const chessRef = useRef(new Chess());
  const minutesRef = useRef(10);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [history, setHistory] = useState<string[]>([]);
  const [color, setColor] = useState("");
  const [winner, setWinner] = useState<string | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [whiteTime, setWhiteTime] = useState(0);
  const [blackTime, setBlackTime] = useState(0);
  const [roomId, setRoomId] = useState("");
  const [whiteName, setWhiteName] = useState("");
  const [blackName, setBlackName] = useState("");
  const [reason, setReason] = useState("");
  const [rating, setRating] = useState<RatingInfo | null>(null);

  const sync = () => {
    setFen(chessRef.current.fen());
    setHistory(chessRef.current.history());
  };

  const reset = () => {
    chessRef.current = new Chess();
    sync();
    setWinner(null);
    setReason("");
    setRating(null);
  };

  useEffect(() => {
    if (!socket) return;
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const type = message.type.toLowerCase().replace("_", "-");
      const data = message.payload ?? message.payLoad;

      if (type === "init-game") {
        reset();
        setColor(data.color);
        setIsWaiting(false);
        setRoomId("");
        setLastMove(null);
        setWhiteTime(data.whiteTime);
        setBlackTime(data.blackTime);
        setWhiteName(data.whiteName ?? "");
        setBlackName(data.blackName ?? "");
      }
      if (type === "queue-cancelled" || type === "error") setIsWaiting(false);
      if (type === "room-created") setRoomId(data.roomId);
      if (type === MOVE) {
        chessRef.current.move(data);
        setLastMove(message.payload);
        sync();
        setWhiteTime(message.payload.whiteTime);
        setBlackTime(message.payload.blackTime);
      }
      if (type === "reconnect") {
        reset();
        data.moves.forEach((m: string) => chessRef.current.move(m));
        sync();
        setColor(data.color);
        setIsWaiting(false);
        setLastMove(chessRef.current.history({ verbose: true }).at(-1) ?? null);
        setWhiteTime(data.whiteTime);
        setBlackTime(data.blackTime);
        setWhiteName(data.whiteName ?? "");
        setBlackName(data.blackName ?? "");
      }
      if (type === GAME_OVER) {
        setWinner(data.winner);
        setReason(data.reason ?? "");
      }
      if (type === "rating-update") {
        setRating({
          rating: data.rating,
          oldRating: data.oldRating,
          change: data.change,
        });
      }
    };

    const rejoin = () => {
      socket.send(JSON.stringify({ type: "rejoin" }));

      const room = new URLSearchParams(window.location.search).get("room");
      if (room) {
        socket.send(JSON.stringify({ type: "join-room", payload: { roomId: room } }));
        window.history.replaceState(null, "", window.location.pathname);
      }
    };
    if (socket.readyState === WebSocket.OPEN) rejoin();
    else socket.addEventListener("open", rejoin, { once: true });

    return () => {
      socket.removeEventListener("open", rejoin);
      socket.onmessage = null;
    };
  }, [socket]);

  const send = (type: string, payload?: object) => {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(payload ? { type, payload } : { type }));
    return true;
  };

  const play = (minutes = 10) => {
    if (isWaiting) return;
    minutesRef.current = minutes;
    if (send("find-match", { minutes })) setIsWaiting(true);
  };

  const cancel = () => {
    send("cancel-match");
    setIsWaiting(false);
  };

  const newGame = () => {
    if (!send("find-match", { minutes: minutesRef.current })) return;
    reset();
    setColor("");
    setWhiteName("");
    setBlackName("");
    setIsWaiting(true);
  };

  const position = new Chess(fen);
  const turn = position.turn();

  useEffect(() => {
    if (!color || winner) return;
    const id = setInterval(() => {
      const setTime = turn === "w" ? setWhiteTime : setBlackTime;
      setTime((t) => Math.max(0, t - 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [color, turn, winner]);

  const myName = color === "white" ? whiteName : blackName;
  const opponentName = color === "white" ? blackName : whiteName;

  return {
    fen,
    board: position.board(),
    turn: position.turn(),
    history,
    color,
    winner,
    isWaiting,
    play,
    cancel,
    newGame,
    resign: () => send(RESIGN),
    lastMove,
    whiteTime,
    blackTime,
    roomId,
    myName,
    opponentName,
    reason,
    rating,
  };
}