import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { MiniBoard } from "../components/MiniBoard";
import { RecentGames } from "../components/game/RecentGames";
import { authClient } from "../lib/neon";
import { Bot, Users } from "lucide-react";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const PUZZLE = "r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9";

export function Home() {
  const [minutes, setMinutes] = useState(10);
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;
  const name = session?.user?.name || "Player";

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main home-main">
        <div className="home">
          <div className="home-head">
            <span className="home-avatar">{name.charAt(0).toUpperCase()}</span>
            <span className="home-name">{name}</span>
          </div>

          <div className="home-card">
            <div className="home-play">
              <h2 className="home-play-title">Play Online</h2>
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
              <button
                className="home-start"
                onClick={() => navigate(`/game?mode=online&minutes=${minutes}`)}
              >
                Start Game
              </button>
              <Link to="/bot" className="home-list-btn">
                <Bot size={18} /> Play Bots
              </Link>
              <button
                className="home-list-btn"
                onClick={() => navigate(`/game?mode=friend&minutes=${minutes}`)}
              >
                <Users size={18} /> Play a Friend
              </button>
            </div>

            <div className="home-tile">
              <MiniBoard fen={PUZZLE} />
              <p className="home-tile-label">Sharpen your tactics</p>
              <Link to="/puzzles" className="home-tile-btn">Solve Puzzles</Link>
            </div>

            <div className="home-tile">
              <MiniBoard fen={START} />
              <p className="home-tile-label">Learn the basics</p>
              <Link to="/learn" className="home-tile-btn">Next Lesson</Link>
            </div>

            <div className="home-tile">
              <MiniBoard fen={START} />
              <p className="home-tile-label">Stockfish bot</p>
              <Link to="/bot" className="home-tile-btn">Play Bots</Link>
            </div>
          </div>

          {userId && <RecentGames userId={userId} />}
        </div>
      </main>
    </div>
  );
}