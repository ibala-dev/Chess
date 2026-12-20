import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { MoveHistory } from "../components/game/MoveHistory";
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

  const isBlack = game.color.charAt(0) === "b";
  const myTurn = game.turn === game.color.charAt(0);
  const turnName = myTurn ? game.myName : game.opponentName;

  const winnerName = game.winner === game.color ? game.myName : game.opponentName;
  const reasonText: Record<string, string> = {
    checkmate: "by checkmate",
    timeout: "on time",
    resignation: "by resignation",
    abandoned: "because the other player left",
  };

  return (
    <div className="app-shell">
      <Sidebar
        onPlay={() => setShowTimes((open) => !open)}
        playMenu={
          !game.color && (showTimes || game.isWaiting) ? (
            <div className="play-menu">
              <select
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="play-select"
              >
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
              </select>
              <Button onClick={() => game.play(minutes)}>
                {game.isWaiting ? "Waiting for opponent..." : "Start"}
              </Button>
              <Button onClick={() => socket.send(JSON.stringify({ type: "create-room", payload: { minutes } }))}>
                Play a friend
              </Button>
              {game.roomId && <Button onClick={handleShare}>Share Game</Button>}
            </div>
          ) : null
        }
      />

      <main onClick={() => setShowTimes(false)} className="app-main game-main">
        <div className="game-board">
          {game.color && (
            <div className={`player-row${playing && !myTurn ? " active" : ""}`}>
              <span className="player-name">{game.opponentName}</span>
              <span className="player-clock">{format(isBlack ? game.whiteTime : game.blackTime)}</span>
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
            <div className={`player-row${playing && myTurn ? " active" : ""}`}>
              <span className="player-name">{game.myName}</span>
              <span className="player-clock">{format(isBlack ? game.blackTime : game.whiteTime)}</span>
            </div>
          )}
        </div>

        {game.color && (
          <aside className="game-panel">
            {game.winner && (
              <div className="result">
                <p className="result-title">
                  {game.winner === "draw" ? "Draw" : `${winnerName} wins!`}
                </p>
                {game.winner !== "draw" && (
                  <p className="result-reason">{reasonText[game.reason] ?? ""}</p>
                )}
                <Button onClick={game.newGame}>New game</Button>
              </div>
            )}
            {playing && (
              <p className={`turn-text${myTurn ? " mine" : ""}`}>{turnName}'s turn</p>
            )}
            <MoveHistory history={game.history} />
            {playing && <Button variant="danger" onClick={game.resign}>Resign</Button>}
          </aside>
        )}
      </main>
    </div>
  );
}
