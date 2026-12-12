import chessImage from "../public/chess.png";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";

export function Landing() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10 ">
      <div className="grid w-full grid-cols-1 items-center gap-10 md:grid-cols-2">
        <div className="flex justify-center">
          <img
            src={chessImage}
            alt="Chess"
            className="h-auto w-full max-w-md rounded-lg object-contain"
          />
        </div>

        <div className="flex flex-col items-center text-center">
          <h1 className="text-4xl font-black text-white! md:text-5xl">
            Play Chess Online on the #2 Site!
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-stone-300">
            Join 250+ million players in the world's largest chess community.
          </p>
          <div className="mt-10 flex w-full justify-center">
            <Button onClick={() => navigate("/game")}>Get Started</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
