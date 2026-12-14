import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { GameOverBanner } from "../components/game/GameOverBanner"
import { MoveHistory } from "../components/game/MoveHistory";
import { TurnStatus } from "../components/game/TurnStatus";
import { useChessGame } from "../hooks/useChessGame";
import { useSocket } from "../hooks/useSocket";
export function Game() {
  const socket = useSocket();
  const game = useChessGame(socket);
  const playing = game.color && !game.winner;

  if (!socket) return <div className="p-8 text-center text-white">Connecting...</div>;

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 items-start gap-6 px-3 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-3">
        {game.winner && (
          <GameOverBanner winner={game.winner} color={game.color} onNewGame={game.newGame} />
        )}
        {playing && <TurnStatus turn={game.turn} color={game.color} />}
        <ChessBoard board={game.board} fen={game.fen} lastMove={game.lastMove} socket={socket} myColor={game.color.charAt(0)} />
        {playing && <Button onClick={game.resign}>Resign</Button>}
      </div>
      <aside className="mx-auto flex w-full max-w-lg justify-center">
        {game.color ? (
          <div className="w-full"><MoveHistory history={game.history} /></div>
        ) : (
          <Button onClick={game.play}>{game.isWaiting ? "Waiting for opponent..." : "Play"}</Button>
        )}
      </aside>
    </div>
  );
}