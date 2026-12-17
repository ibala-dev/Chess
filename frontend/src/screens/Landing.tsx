  import chessVideo from "../public/chessAnimation.mp4";
  import { Link, useNavigate } from "react-router-dom";
  import { SignedIn, SignedOut } from "@neondatabase/neon-js/auth/react";
  import { Button } from "../components/Button";

  export function Landing() {
    const navigate = useNavigate();

    return (
      <div className="relative mx-auto flex min-h-screen max-w-[1600px] items-center px-6 py-10 ">
   <div className="fixed bottom-6 left-6 text-2xl">
   <SignedOut>
    <Link to="/auth/sign-in" className="font-semibold text-white hover:underline">
      Sign In
    </Link>
      </SignedOut>
      <SignedIn>
    <Link to="/auth/sign-out" className="font-semibold text-white hover:underline">
      Sign Out
    </Link>
  </SignedIn>
</div>

    <div className="grid w-full grid-cols-1 items-center gap-10 md:grid-cols-[3fr_2fr] ">
      <div className="flex w-full justify-center">
        <video
          src={chessVideo}
          autoPlay
          loop
          muted
          playsInline
          className="h-auto max-h-[85vh] w-full object-contain"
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