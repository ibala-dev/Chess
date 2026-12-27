import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { MoveControls } from "../components/game/MoveControls";
import { MoveHistory } from "../components/game/MoveHistory";
import { PlayerStrip } from "../components/game/PlayerStrip";
import { Sidebar } from "../components/Sidebar";
import { useChessGame } from "../hooks/useChessGame";
import { useGameView } from "../hooks/useGameView";
import { useSocket } from "../hooks/useSocket";
import { useState } from "react";
import "../styles/gameview.css";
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
  // which move is on screen: display only, the real game below is never touched by it
  const view = useGameView(game.history);
  const playing = game.color && !game.winner;

  if (!socket) return <div className="p-8 text-center text-white">Connecting...</div>;

  const isBlack = game.color.charAt(0) === "b";
  const myTurn = game.turn === game.color.charAt(0);
  const turnName = myTurn ? game.myName : game.opponentName;

  // captured pieces and material always describe the position that is on screen
  const stats = view.position;
  const opponentIsWhite = isBlack;
  const whiteLead = Math.max(0, stats.advantage);
  const blackLead = Math.max(0, -stats.advantage);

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
            <PlayerStrip
              name={game.opponentName}
              advantage={opponentIsWhite ? whiteLead : blackLead}
              captured={opponentIsWhite ? stats.capturedByWhite : stats.capturedByBlack}
              capturedColor={opponentIsWhite ? "b" : "w"}
              clock={format(isBlack ? game.whiteTime : game.blackTime)}
              active={!!playing && !myTurn}
            />
          )}

          <ChessBoard
            key={view.isLive ? "live" : "history"} // a fresh board each time, so no stale selection carries over
            board={view.isLive ? game.board : stats.board}
            fen={view.isLive ? game.fen : stats.fen}
            lastMove={view.isLive ? game.lastMove : stats.lastMove}
            myColor={game.color.charAt(0)}
            readOnly={!view.isLive}
            onMove={(move) => {
              if (!view.isLive) return; // an earlier position can never be played from
              socket.send(JSON.stringify({ type: "move", payload: move }));
            }}
          />

          {game.color && (
            <PlayerStrip
              name={game.myName}
              advantage={opponentIsWhite ? blackLead : whiteLead}
              captured={opponentIsWhite ? stats.capturedByBlack : stats.capturedByWhite}
              capturedColor={opponentIsWhite ? "w" : "b"}
              clock={format(isBlack ? game.blackTime : game.whiteTime)}
              active={!!playing && myTurn}
            />
          )}

          {game.color && (
            <MoveControls
              ply={view.ply}
              total={view.total}
              isLive={view.isLive}
              san={stats.lastMove?.san ?? null}
              newMoves={view.newMoves}
              onFirst={view.first}
              onPrevious={view.previous}
              onNext={view.next}
              onLatest={view.latest}
            />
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
