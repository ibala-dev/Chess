import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { Sparkline } from "../components/Sparkline";
import { getAuthToken } from "../lib/neon";

type RatingCard = {
  minutes: number;
  rating: number;
  lastChange: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  history: number[];
};
type GameRow = {
  id: string;
  minutes: number;
  whiteName: string;
  blackName: string;
  iAmWhite: boolean;
  outcome: "win" | "loss" | "draw";
  change: number;
  moves: number;
  date: string;
};
type ProfileData = {
  userId: string;
  name: string | null;
  ratings: RatingCard[];
  totalGames: number;
  games: GameRow[];
};

const API = (import.meta.env.VITE_WS_URL as string).replace(/^ws/, "http");

export function Profile() {
  const { userId } = useParams();
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    (async () => {
      try {
        const token = await getAuthToken();
        const res = await fetch(`${API}/api/profile/${encodeURIComponent(userId ?? "")}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`Error ${res.status}`);
        const json = (await res.json()) as ProfileData;
        if (!cancelled) setData(json);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main profile-main">
        {error && <p className="profile-msg">Could not load profile: {error}</p>}
        {!data && !error && <p className="profile-msg">Loading...</p>}
        {data && (
          <div className="profile">
            <h1 className="profile-name">{data.name ?? "Player"}</h1>

            <div className="rating-cards">
              {data.ratings.map((r) => (
                <div key={r.minutes} className="rating-card">
                  <div className="rating-card-top">
                    <span className="rating-card-label">{r.minutes} min</span>
                    <span className="rating-card-value">{r.rating}</span>
                    {r.lastChange !== 0 && (
                      <span className={`rating-delta ${r.lastChange > 0 ? "up" : "down"}`}>
                        {r.lastChange > 0 ? "▲" : "▼"} {Math.abs(r.lastChange)}
                      </span>
                    )}
                  </div>
                  <Sparkline values={r.history.length ? r.history : [r.rating]} />
                  <div className="rating-card-stats">
                    {r.wins}W · {r.losses}L · {r.draws}D
                  </div>
                </div>
              ))}
            </div>

            <div className="history">
              <h2 className="history-title">
                Game History <span>({data.totalGames})</span>
              </h2>
              {data.games.length === 0 ? (
                <p className="profile-msg">No rated games yet.</p>
              ) : (
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Players</th>
                      <th>Result</th>
                      <th>Rating</th>
                      <th>Moves</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.games.map((g) => (
                      <tr key={g.id}>
                        <td>{g.minutes} min</td>
                        <td>
                          <div className={g.iAmWhite ? "me" : ""}>⬜ {g.whiteName}</div>
                          <div className={g.iAmWhite ? "" : "me"}>⬛ {g.blackName}</div>
                        </td>
                        <td>
                          <span className={`badge ${g.outcome}`}>
                            {g.outcome === "win" ? "Win" : g.outcome === "loss" ? "Loss" : "Draw"}
                          </span>
                        </td>
                        <td>
                          <span className={`rating-delta ${g.change > 0 ? "up" : g.change < 0 ? "down" : "flat"}`}>
                            {g.change > 0 ? "+" : ""}
                            {g.change}
                          </span>
                        </td>
                        <td>{g.moves}</td>
                        <td>{new Date(g.date).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}