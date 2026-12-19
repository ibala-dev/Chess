import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Chess } from "chess.js";
import { ChessBoard } from "../components/board/ChessBoard";
import { Button } from "../components/Button";
import { Sidebar } from "../components/Sidebar";
import { lessons, type Lesson as LessonType } from "../data/lessons";

export function Learn() {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar />
      <main className="mx-auto w-full max-w-3xl p-6">
        <h1 className="mb-6 text-3xl font-black text-white">Learn</h1>
        <div className="flex flex-col gap-3">
          {lessons.map((lesson) => (
            <Link
              key={lesson.id}
              to={`/learn/${lesson.id}`}
              className="rounded-lg bg-[#262522] p-5 text-white hover:bg-white/10"
            >
              <h2 className="text-xl font-bold">{lesson.title}</h2>
              <p className="mt-1 text-stone-300">{lesson.summary}</p>
              <p className="mt-2 text-sm text-stone-400">
                {lesson.steps.length} {lesson.steps.length === 1 ? "step" : "steps"}
              </p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}

function LessonBoard({ lesson }: { lesson: LessonType }) {
  const [index, setIndex] = useState(0);
  const step = lesson.steps[index];
  const [fen, setFen] = useState(step.fen);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [state, setState] = useState<"playing" | "correct" | "wrong">("playing");

  const isLastStep = index === lesson.steps.length - 1;
  const myColor = step.fen.split(" ")[1] === "w" ? "w" : "b";

  const onMove = ({ from, to }: { from: string; to: string }) => {
    if (state === "correct") return;
    if (from !== step.from || to !== step.to) {
      setState("wrong");
      return;
    }
    const chess = new Chess(fen);
    const done = chess.move({ from, to });
    setFen(chess.fen());
    setLast({ from: done.from, to: done.to });
    setState("correct");
  };

  const next = () => {
    const nextStep = lesson.steps[index + 1];
    setIndex(index + 1);
    setFen(nextStep.fen);
    setLast(null);
    setState("playing");
  };

  const restart = () => {
    setIndex(0);
    setFen(lesson.steps[0].fen);
    setLast(null);
    setState("playing");
  };

  return (
    <>
      <div className="w-full max-w-[calc(100dvh-6rem)]">
        <ChessBoard board={new Chess(fen).board()} fen={fen} lastMove={last} myColor={myColor} onMove={onMove} />
      </div>

      <aside className="flex w-full max-w-lg flex-col gap-3 rounded-lg bg-[#262522] p-5 text-white lg:w-80">
        <p className="text-sm text-stone-400">
          Step {index + 1} of {lesson.steps.length}
        </p>
        <p className="text-lg">{step.instruction}</p>

        {state === "wrong" && (
          <p className="text-red-400">Not quite. {step.hint ?? "Try a different move."}</p>
        )}
        {state === "correct" && <p className="font-semibold text-[#01C353]">Correct!</p>}

        {state === "correct" && !isLastStep && <Button onClick={next}>Next step</Button>}
        {state === "correct" && isLastStep && (
          <>
            <p className="font-semibold">Lesson complete.</p>
            <Button onClick={restart}>Try again</Button>
            <Link to="/learn" className="text-center text-[#0ADFED] hover:underline">
              Back to lessons
            </Link>
          </>
        )}
      </aside>
    </>
  );
}

export function Lesson() {
  const { id } = useParams();
  const lesson = lessons.find((l) => l.id === id);

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-3 lg:flex-row lg:items-start">
        {lesson ? (
          <LessonBoard key={lesson.id} lesson={lesson} />
        ) : (
          <div className="text-white">
            Lesson not found. <Link to="/learn" className="text-[#0ADFED] underline">Back to lessons</Link>
          </div>
        )}
      </main>
    </div>
  );
}
