import { type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Gamepad2, Puzzle, BotIcon, GraduationCap, User } from "lucide-react";
import chesslogo from "../public/chesslogo.png";
import { LogoutButton } from "./LogoutButton";
import { PlayerProfile } from "./PlayerProfile";
import { authClient } from "../lib/neon";

export function Sidebar({ onPlay, playMenu }: { children?: ReactNode; onPlay?: () => void; playMenu?: ReactNode }) {
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;

  const links = [
    { to: "/game", label: "Play", icon: Gamepad2 },
    { to: "/puzzles", label: "Puzzles", icon: Puzzle },
    { to: "/bot", label: "Play Bot", icon: BotIcon },
    { to: "/learn", label: "Learn", icon: GraduationCap },
    ...(userId ? [{ to: `/profile/${userId}`, label: "Profile", icon: User }] : []),
  ];

  return (
    <nav aria-label="Main" className="sidebar">
      <div className="sidebar-inner">
        <NavLink to="/" aria-label="Home" className="sidebar-logo">
          <img src={chesslogo} alt="Chess" />
        </NavLink>

        {links.map(({ to, label, icon: Icon }) => (
          <div key={to} className="sidebar-item">
            <NavLink
              to={to}
              onClick={(e) => {
                if (to === "/game" && onPlay) {
                  e.preventDefault();
                  onPlay();
                }
              }}
              className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
            >
              <Icon size={22} />
              <span className="sidebar-label">{label}</span>
            </NavLink>

            {to === "/game" && playMenu && <div className="sidebar-menu">{playMenu}</div>}
          </div>
        ))}

        <div className="sidebar-bottom">
          <PlayerProfile />
          <LogoutButton />
        </div>
      </div>
    </nav>
  );
}