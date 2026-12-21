  import { ChessBoard } from "../components/board/ChessBoard";
  import { Button } from "../components/Button";
  import { MoveHistory } from "../components/game/MoveHistory";
  import { RecentGames } from "../components/game/RecentGames";
  import { ResultModal } from "../components/game/ResultModal";
  import { Sidebar } from "../components/Sidebar";
  import { useChessGame } from "../hooks/useChessGame";
  import { useSocket } from "../hooks/useSocket";
  import { authClient } from "../lib/neon";
  import { useEffect, useState } from "react";
  import { Link } from "react-router-dom";
  import { Zap, Bot, Users, History } from "lucide-react";

  const format = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  export function Game() {
    const params = new URLSearchParams(window.location.search);
    const [minutes, setMinutes] = useState(() => {
      const m = Number(params.get("minutes"));
      return [10, 15, 30].includes(m) ? m : 10;
    });
    const [mode, setMode] = useState<"online" | "friend" | null>(() => {
      const m = params.get("mode");
      return m === "online" || m === "friend" ? m : null;
    });
    const [dismissed, setDismissed] = useState(false);
    const { data: session } = authClient.useSession();

    const socket = useSocket();
    const game = useChessGame(socket);
    const playing = game.color && !game.winner;

    useEffect(() => {
      if (!game.winner) setDismissed(false);
    }, [game.winner]);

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

    if (!socket) return <div className="p-8 text-center text-white">Connecting...</div>;

    const isBlack = game.color.charAt(0) === "b";
    const myTurn = game.turn === game.color.charAt(0);
    const turnName = myTurn ? game.myName : game.opponentName;
    const userId = session?.user?.id;
    const myDisplayName = session?.user?.name || "You";

    const timeChips = (
      <div className="time-chips">
        {[10, 15, 30].map((m) => (
          <button
            key={m}
            className={`time-chip${minutes === m ? " on" : ""}`}
            onClick={() => setMinutes(m)}
          >
            {m} min
          </button>
        ))}
      </div>
    );

    return (
      <div className="app-shell">
        <Sidebar />

        <main className="app-main game-main">
          <div className="game-board">
            {game.color ? (
              <div className={`player-row${playing && !myTurn ? " active" : ""}`}>
                <span className="player-name">{game.opponentName}</span>
                <span className="player-clock">{format(isBlack ? game.whiteTime : game.blackTime)}</span>
              </div>
            ) : (
              <div className="player-row">
                <span className="player-name">Opponent</span>
              </div>
            )}

            <div className="board-wrap">
              <ChessBoard
                board={game.board}
                fen={game.fen}
                lastMove={game.lastMove}
                myColor={game.color.charAt(0)}
                onMove={(move) => socket.send(JSON.stringify({ type: "move", payload: move }))}
              />
              {game.winner && !dismissed && (
                <ResultModal
                  winner={game.winner}
                  reason={game.reason}
                  rating={game.rating}
                  minutes={minutes}
                  profileLink={userId ? `/profile/${userId}` : undefined}
                  onNewGame={() => game.newGame()}
                  onClose={() => setDismissed(true)}
                />
              )}
            </div>

            {game.color ? (
              <div className={`player-row${playing && myTurn ? " active" : ""}`}>
                <span className="player-name">{game.myName}</span>
                <span className="player-clock">{format(isBlack ? game.blackTime : game.whiteTime)}</span>
              </div>
            ) : (
              <div className="player-row">
                <span className="player-name">{myDisplayName}</span>
              </div>
            )}

            {userId && <RecentGames userId={userId} refreshKey={game.rating} />}
          </div>

          {!game.color && (
            <aside className="game-panel play-panel">
              <h2 className="play-title">Play Chess</h2>

              <button
                className={`play-card${mode === "online" ? " open" : ""}`}
                onClick={() => setMode(mode === "online" ? null : "online")}
              >
                <Zap size={34} className="play-card-icon" />
                <span>
                  <strong>Play Online</strong>
                  <small>Play vs a person of similar skill</small>
                </span>
              </button>
              {mode === "online" && (
                <div className="play-options">
                  {timeChips}
                  {game.isWaiting ? (
                    <>
                      <p className="play-hint">Searching for an opponent...</p>
                      <Button variant="danger" onClick={game.cancel}>Cancel</Button>
                    </>
                  ) : (
                    <Button onClick={() => game.play(minutes)}>Start</Button>
                  )}
                </div>
              )}

              <Link to="/bot" className="play-card">
                <Bot size={34} className="play-card-icon" />
                <span>
                  <strong>Play Bots</strong>
                  <small>Challenge a bot from Easy to Hard</small>
                </span>
              </Link>

              <button
                className={`play-card${mode === "friend" ? " open" : ""}`}
                onClick={() => setMode(mode === "friend" ? null : "friend")}
              >
                <Users size={34} className="play-card-icon" />
                <span>
                  <strong>Play a Friend</strong>
                  <small>Invite a friend to a game of chess</small>
                </span>
              </button>
              {mode === "friend" && (
                <div className="play-options">
                  {timeChips}
                  {game.roomId ? (
                    <>
                      <p className="play-hint">Link ready. Waiting for your friend...</p>
                      <Button onClick={handleShare}>Share Game</Button>
                    </>
                  ) : (
                    <Button
                      onClick={() =>
                        socket.send(JSON.stringify({ type: "create-room", payload: { minutes } }))
                      }
                    >
                      Create invite link
                    </Button>
                  )}
                </div>
              )}

              {userId && (
                <Link to={`/profile/${userId}`} className="play-link">
                  <History size={16} /> Game History
                </Link>
              )}
            </aside>
          )}

          {game.color && (
            <aside className="game-panel">
              {game.winner && dismissed && <Button onClick={game.newGame}>New game</Button>}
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