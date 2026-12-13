export function GameOverBanner({ winner, color, onNewGame }: {
  winner: string;
  color: string;
  onNewGame: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-[#CEAE82] p-4 text-center text-white">
      <div className="text-2xl">
        {winner === "draw"
          ? "Game over: Draw"
          : `Game over: ${winner} wins ${winner === color ? "🎉" : ""}`}
      </div>
      <button className="cursor-pointer rounded-xl bg-[#2f2e2b] px-6 py-2" onClick={onNewGame}>
        New Game
      </button>
    </div>
  );
}