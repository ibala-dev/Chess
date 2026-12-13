export function MoveHistory({ history }: { history: string[] }) {
  return (
    <div className="rounded-xl bg-neutral-800 p-4 text-white">
      <h2 className="mb-3 text-center text-xl font-bold">Move History</h2>
      <div className="max-h-80 overflow-y-auto">
        {history.map((move, i) =>
          i % 2 === 0 ? (
            <div key={i} className="grid grid-cols-[3rem_1fr_1fr] py-1">
              <span className="text-neutral-400">{i / 2 + 1}.</span>
              <span>{move}</span>
              <span>{history[i + 1]}</span>
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}