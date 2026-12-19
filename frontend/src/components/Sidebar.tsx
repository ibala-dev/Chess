import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Gamepad2, Puzzle, BotIcon } from "lucide-react";
import chesslogo from "../public/chesslogo.png";
import { PlayerProfile } from "./PlayerProfile";
import { LogoutButton } from "./LogoutButton";

const links = [
  { to: "/game", label: "Play", icon: Gamepad2 },
  { to: "/puzzles", label: "Puzzles", icon: Puzzle },
  { to: "/bot", label: "Play Bot", icon: BotIcon },
];

export function Sidebar({ children, onPlay }: { children?: ReactNode; onPlay?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-2 bg-[#262522] p-4 lg:min-h-screen lg:w-56">
      <NavLink to="/" aria-label="Home" className="mb-4">
        <img src={chesslogo} alt="Chess" className="w-32" />
      </NavLink>

      {links.map(({ to, label, icon: Icon }) => (
        
        <NavLink
          key={to}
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
      ))}

      {children}

      <div className="mt-auto flex flex-col gap-2 border-t border-white/10 pt-4">
        <PlayerProfile />
        <LogoutButton />
      </div>
    </nav>
  );
}