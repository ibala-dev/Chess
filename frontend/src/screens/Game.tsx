import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { GameOverBanner } from "../components/game/GameOverBanner"
import { MoveHistory } from "../components/game/MoveHistory";
import { TurnStatus } from "../components/game/TurnStatus";
import { useChessGame } from "../hooks/useChessGame";
import { useSocket } from "../hooks/useSocket";
import { PlayerProfile } from '../components/PlayerProfile';
import { LogoutButton } from '../components/LogoutButton';
import { useState } from "react";
import { Link } from "react-router-dom";
import chesslogo from "../public/chesslogo.png";
const format = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function Game() {
const [minutes, setMinutes] = useState(10);
const [showTimes, setShowTimes] = useState(false);
const handleShare = async () => {
  const roomLink = `${window.location.origin}${window.location.pathname}?room=${game.roomId}`;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "Join my Chess Game",
        text: "Let's play chess together!",
        url: roomLink,
      });
    } else {
      await navigator.clipboard.writeText(roomLink);
      alert("Room link copied!");
    }
  } catch (error) {
    console.log(error);
  }
};

  const socket = useSocket();
  const game = useChessGame(socket);
  const playing = game.color && !game.winner;

  if (!socket) return <div className="p-8 text-center text-white">Connecting...</div>;
    return (
      <div className="flex min-h-screen flex-col lg:flex-row">
        
        <nav className="flex items-center justify-between gap-4 bg-[#262522] p-4 lg:w-52 lg:flex-col lg:items-start">
             <img src={chesslogo} alt="Chess Logo" />
  <div className="flex items-center gap-4 lg:mt-auto lg:flex-col lg:items-start">
    <LogoutButton />
    <Link to="/puzzles" className="text-white hover:underline">Puzzles</Link>
    <PlayerProfile/>
  </div>
</nav>
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-3 lg:flex-row lg:items-stretch">
        <div className="flex w-full max-w-[calc(100dvh-8rem)] flex-col justify-center gap-2">
        {game.color && (
          <div className="text-white">Opponent: {format(game.color.charAt(0) === "b" ? game.whiteTime : game.blackTime)}</div>
        )}
    <ChessBoard
  board={game.board}
  fen={game.fen}
  lastMove={game.lastMove}
  myColor={game.color.charAt(0)}
  onMove={(move) => socket.send(JSON.stringify({ type: "move", payload: move }))}
    />
        {game.color && (
          <div className="text-white">You: {format(game.color.charAt(0) === "b" ? game.blackTime : game.whiteTime)}</div>
        )}
      </div>
    
      <aside className="flex w-full max-w-lg flex-col gap-3 rounded-lg bg-[#262522] p-4 lg:w-80">
        {game.winner && (
          <GameOverBanner winner={game.winner} color={game.color} onNewGame={game.newGame} />
        )}
        {playing && <TurnStatus turn={game.turn} color={game.color} />}
  {game.color ? (
    <MoveHistory history={game.history} />
  ) : (
    <>
      <Button onClick={() => setShowTimes(true)}>
  {game.isWaiting ? "Waiting for opponent..." : "Play Online"}
</Button>

{showTimes && !game.isWaiting && (
  <>
    <select
      value={minutes}
      onChange={(e) => setMinutes(Number(e.target.value))}
      className="w-full rounded bg-stone-700 p-3 text-white"
    >
      <option value={10}>10 minutes</option>
      <option value={15}>15 minutes</option>
      <option value={30}>30 minutes</option>
    </select>
    <Button onClick={() => game.play()}>Start</Button>
  </>
)}
      <Button onClick={() => socket.send(JSON.stringify({ type: "create-room", minutes }))}>
       Play a friend
      </Button>
      {game.roomId && (
      <div className="text-white break-all">
        Send this link to your friend:
        <button onClick={handleShare}>
          Share Game
        </button>
      </div>

      )}
    </>
  )}
        {playing && <Button onClick={game.resign}>Resign</Button>}
</aside>
      </main>
          
    </div>
  );
}
