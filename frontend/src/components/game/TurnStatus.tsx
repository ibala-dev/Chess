export function TurnStatus({ turn, color }: { turn: "w" | "b"; color: string }) {
  const myTurn = turn === color.charAt(0);
  return (
    <div
      className={`flex h-14 items-center justify-center rounded-xl text-xl text-white ${
        myTurn ? "bg-[#739552]" : "bg-neutral-700"
      }`}
    >
      {myTurn ? "Your turn" : "Opponent's turn"} ({turn === "w" ? "White" : "Black"})
    </div>
  );
}