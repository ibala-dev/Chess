import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { puzzles } from "../data";

function Puzzle({ puzzle }: { puzzle: (typeof puzzles)[number] }) {
  const [fen, setFen] = useState(puzzle.fen);
  const [step, setStep] = useState(0);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [wrong, setWrong] = useState(false);

  // the side that does not make the setup move is the player
  const myColor = puzzle.fen.split(" ")[1] === "w" ? "b" : "w";
  const solved = step === puzzle.moves.length;

  const apply = (move: string, nextStep: number) => {
    const chess = new Chess(fen);
    const done = chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
    setFen(chess.fen());
    setLast(done);
    setStep(nextStep);
    setWrong(false);
  };

  useEffect(() => {
    if (solved || step % 2 !== 0) return;
    const timer = setTimeout(() => apply(puzzle.moves[step], step + 1), 500);
    return () => clearTimeout(timer);
  }, [step]);

  const onMove = ({ from, to, promotion = "" }: { from: string; to: string; promotion?: string }) => {
    if (solved || step % 2 === 0) return;
    const move = from + to + promotion;
    if (move === puzzle.moves[step]) return apply(move, step + 1);
    try {
      const chess = new Chess(fen);
      chess.move({ from, to, promotion: promotion || undefined });
      if (chess.isCheckmate()) apply(move, puzzle.moves.length);
      else setWrong(true);
    } catch {
    }
  };

  return (
    <>
      <p className="text-center text-white">
        {solved ? "Solved!" : wrong ? "Try again" : `Find the best move for ${myColor === "w" ? "White" : "Black"}`}
        {` (rating ${puzzle.rating})`}
      </p>
      <ChessBoard board={new Chess(fen).board()} fen={fen} lastMove={last} myColor={myColor} onMove={onMove} />
    </>
  );
}

export function Puzzles() {
  const [index, setIndex] = useState(0);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-3 px-3 py-6">
      <Puzzle key={index} puzzle={puzzles[index]} />
      <Button onClick={() => setIndex((index + 1) % puzzles.length)}>Next puzzle</Button>
    </div>
  );
}