export type GameRow = {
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

export function GameHistoryTable({ games }: { games: GameRow[] }) {
  if (games.length === 0) return <p className="profile-msg">No rated games yet.</p>;
  return (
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
        {games.map((g) => (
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
  );
}