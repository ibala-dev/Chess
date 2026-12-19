import { type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Gamepad2, Puzzle, BotIcon } from "lucide-react";
import chesslogo from "../public/chesslogo.png";
import { LogoutButton } from "./LogoutButton";
import { PlayerProfile } from "./PlayerProfile";
const links = [
  { to: "/game", label: "Play", icon: Gamepad2 },
  { to: "/puzzles", label: "Puzzles", icon: Puzzle },
  { to: "/bot", label: "Play Bot", icon: BotIcon },
];

export function Sidebar({onPlay, playMenu }: { children?: ReactNode; onPlay?: () => void; playMenu?: ReactNode }) {
  return (
   <nav aria-label="Main" className="flex flex-col gap-2 bg-[#262522] p-4 lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:shrink-0">
      <NavLink to="/" aria-label="Home" className="mb-4">
        <img src={chesslogo} alt="Chess" className="w-32" />
      </NavLink>

   {links.map(({ to, label, icon: Icon }) => (
  <div key={to} className="relative">
    <NavLink
      to={to}
      onClick={(e) => {
        if (to === "/game" && onPlay) {
          e.preventDefault();
          onPlay();
        }
      }}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded px-3 py-2 font-semibold text-white hover:bg-white/10 ${
          isActive ? "bg-white/10" : ""
        }`
      }
    >
      <Icon size={22} />
      {label}
    </NavLink>

    {to === "/game" && playMenu && (
      <div className="mt-2 rounded-lg bg-[#262522] p-3 lg:absolute lg:left-full lg:top-0 lg:z-40 lg:mt-0 lg:ml-2 lg:w-56 lg:shadow-xl">
        {playMenu}
      </div>
    )}
  </div>
))}
<div className="mt-auto flex flex-col gap-2 border-t border-white/10 pt-4">
  <PlayerProfile />
  <LogoutButton />
</div>
    </nav>
  );
}