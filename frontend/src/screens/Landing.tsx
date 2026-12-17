import chessImage from "../public/chess.png";
import { Link, useNavigate } from "react-router-dom";
import { SignedIn, SignedOut, UserButton } from "@neondatabase/neon-js/auth/react";
import { Button } from "../components/Button";

export function Landing() {
  const navigate = useNavigate();

  return (
    <div className="relative mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10">
      <header className="absolute top-6 right-6">
        <SignedOut>
          <Link to="/auth/sign-in" className="font-semibold text-white hover:underline">
            Login
          </Link>
        </SignedOut>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </header>

      <div className="grid w-full grid-cols-1 items-center gap-10 md:grid-cols-2">
        <div className="flex justify-center w-100">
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