  import { ChessBoard } from "../components/board/ChessBoard";
  import { Button } from "../components/Button";
  import { GameOverBanner } from "../components/game/GameOverBanner"
  import { MoveHistory } from "../components/game/MoveHistory";
  import { TurnStatus } from "../components/game/TurnStatus";
  import { Sidebar } from "../components/Sidebar";
  import { useChessGame } from "../hooks/useChessGame";
  import { useSocket } from "../hooks/useSocket";
  import { useState } from "react";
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
          
  <Sidebar
    onPlay={() => setShowTimes((open) => !open)}
    playMenu={
      !game.color && (showTimes || game.isWaiting) ? (
        <div className="flex w-full flex-col gap-3 py-2">
          <select
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            className="w-full rounded bg-stone-700 p-3 text-white"
          >
            <option value={10}>10 minutes</option>
            <option value={15}>15 minutes</option>
            <option value={30}>30 minutes</option>
          </select>
          <Button onClick={() => game.play(minutes)}>
            {game.isWaiting ? "Waiting for opponent..." : "Start"}
          </Button>
          <Button onClick={() => socket.send(JSON.stringify({ type: "create-room", minutes }))}>
            Play a friend
          </Button>
          {game.roomId && <Button onClick={handleShare}>Share Game</Button>}
        </div>
      ) : null
    }
  />
          <main onClick={() => setShowTimes(false)} className="flex flex-1 flex-col items-center justify-center gap-4 p-3 lg:flex-row lg:items-stretch">
          <div className="flex w-full max-w-[calc(100dvh-8rem)] flex-col justify-center gap-2">
          {game.color && (
            <div className="flex justify-between text-white">
              <span className="text-xl font-bold">{game.opponentName}</span>
              <span className="rounded bg-black/30 px-3 py-1 text-xl font-bold tabular-nums">
                {format(game.color.charAt(0) === "b" ? game.whiteTime : game.blackTime)}
              </span>
            </div>
          )}
      <ChessBoard
          board={game.board}
        fen={game.fen}
    lastMove={game.lastMove}
    myColor={game.color.charAt(0)}
    onMove={(move) => socket.send(JSON.stringify({ type: "move", payload: move }))}
      />
          {game.color && (
            <div className="flex justify-between text-white">
              <span className="text-xl font-bold">{game.myName}</span>
              <span className="rounded bg-black/30 px-3 py-1 text-xl font-bold tabular-nums">
                {format(game.color.charAt(0) === "b" ? game.blackTime : game.whiteTime)}
              </span>
            </div>
          )}
        </div>
      
          {game.color && (
            <aside className="flex w-full max-w-lg flex-col gap-3 rounded-lg bg-[#262522] p-4 lg:w-80">
              {game.winner && (
                  <GameOverBanner
                    winner={
                      game.winner === "black"
                        ? (game.color === "b" ? game.myName : game.opponentName)
                        : (game.color === "w" ? game.myName : game.opponentName)
                    }
                    color={game.color}
                    onNewGame={game.newGame}
                  />
                )}
              {playing && <TurnStatus turn={game.turn} color={game.color} />}
              <MoveHistory history={game.history} />
              {playing && <Button variant="danger" onClick={game.resign}>Resign</Button>}
            </aside>
          )}
        </main>
            
      </div>
    );
  }
