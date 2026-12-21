import { useEffect, useState } from "react";
import { getAuthToken } from "../../lib/neon";
import { GameHistoryTable, type GameRow } from "./GameHistoryTable";

const API = (import.meta.env.VITE_WS_URL as string).replace(/^ws/, "http");

export function RecentGames({ userId, refreshKey }: { userId: string; refreshKey?: unknown }) {
  const [games, setGames] = useState<GameRow[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getAuthToken();
        const res = await fetch(`${API}/api/profile/${encodeURIComponent(userId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) {
          setGames((json.games as GameRow[]).slice(0, 5));
          setTotal(json.totalGames);
        }
      } catch {
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, refreshKey]);

  return (
    <div className="history">
      <h2 className="history-title">
        Game History <span>({total})</span>
      </h2>
      <GameHistoryTable games={games} />
    </div>
  );
}