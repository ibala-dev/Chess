import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { GameOverBanner } from "../components/game/GameOverBanner"
import { MoveHistory } from "../components/game/MoveHistory";
import { TurnStatus } from "../components/game/TurnStatus";
import { useChessGame } from "../hooks/useChessGame";
import { useSocket } from "../hooks/useSocket";
import { PlayerProfile } from '../components/PlayerProfile';
const format = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function Game() {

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
      <div className="grid w-full grid-cols-1 items-start gap-6 px-3 py-6 lg:grid-cols-[12rem_minmax(0,1fr)_18rem]">
        <div className="mx-auto w-full max-w-lg">
          <div className="w-full">
            <PlayerProfile/>
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-lg flex-col gap-3">
        {game.winner && (
          <GameOverBanner winner={game.winner} color={game.color} onNewGame={game.newGame} />
        )}
        {playing && <TurnStatus turn={game.turn} color={game.color} />}
        {game.color && (
  <div className="flex justify-between text-white">
    <span>White: {format(game.whiteTime)}</span>
    <span>Black: {format(game.blackTime)}</span>
    
  </div>
)} 
<ChessBoard board={game.board} fen={game.fen} lastMove={game.lastMove} socket={socket} myColor={game.color.charAt(0)} />
{playing && <Button onClick={game.resign}>Resign</Button>}
      </div>
    
      <aside className="mx-auto flex w-full max-w-lg flex-col gap-3">
  {game.color ? (
    <MoveHistory history={game.history} />
  ) : (
    <>
      <Button onClick={game.play}>
        {game.isWaiting ? "Waiting for opponent..." : "Play Online"}
      </Button>
      <Button onClick={() => socket.send(JSON.stringify({ type: "create-room" }))}>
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
</aside>
          
    </div>
  );
}