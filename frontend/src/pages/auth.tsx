import { AuthView } from "@neondatabase/neon-js/auth/react/ui";
import { Link, useParams } from "react-router-dom";
import chesslogo from "../public/chesslogo.png";

export function Auth() {
  const { pathname } = useParams();

  return (
    <div className="auth-theme flex min-h-screen flex-col items-center justify-center gap-6 bg-[#181818] px-4 py-10 text-[#F2FFF8]">
      <Link to="/">
        <img src={chesslogo} alt="Chess" className="w-40" />
      </Link>

      <div className="auth-glow w-full max-w-sm rounded-xl">
        <AuthView pathname={pathname} />
      </div>
    </div>
  );
}