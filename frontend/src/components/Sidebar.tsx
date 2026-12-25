import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Gamepad2, Puzzle, BotIcon, GraduationCap, User,
  Users, Mail, Bell, Settings, SlidersHorizontal, PanelLeft,
  Contrast, ArrowLeftToLine, HelpCircle, LogOut,Activity
} from "lucide-react";
import chesslogo from "../public/chesslogo.png";
import { PlayerProfile } from "./PlayerProfile";
import { SidePanel, type PanelKind } from "./SidePanel";
import { authClient } from "../lib/neon";
export function Sidebar({ onPlay, playMenu }: { children?: ReactNode; onPlay?: () => void; playMenu?: ReactNode }) {
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<PanelKind | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open && !panel) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPanel(null);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, panel]);

  const togglePanel = (kind: PanelKind) => {
    setOpen(false);
    setPanel((p) => (p === kind ? null : kind));
  };

  const links = [
    { to: "/game", label: "Play", icon: Gamepad2 },
    { to: "/puzzles", label: "Puzzles", icon: Puzzle },
    { to: "/bot", label: "Play Bot", icon: BotIcon },
    { to: "/learn", label: "Learn", icon: GraduationCap },
    { to: "/analyze", label: "Analysis", icon: Activity },
    ...(userId ? [{ to: `/profile/${userId}`, label: "Profile", icon: User }] : []),
  ];

  const logout = async () => {
    setOpen(false);
    try {
      await authClient.signOut();
    } finally {
      navigate("/");
    }
  };

  return (
    <nav aria-label="Main" className={`sidebar${collapsed ? " collapsed" : ""}`}>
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

          <div className="sb-icons" ref={menuRef}>
            <button className={`sb-icon${panel === "friends" ? " on" : ""}`} aria-label="Friends" title="Friends" onClick={() => togglePanel("friends")}><Users size={20} /></button>
            <button className={`sb-icon${panel === "messages" ? " on" : ""}`} aria-label="Messages" title="Messages" onClick={() => togglePanel("messages")}><Mail size={20} /></button>
            <button className={`sb-icon${panel === "notifications" ? " on" : ""}`} aria-label="Notifications" title="Notifications" onClick={() => togglePanel("notifications")}><Bell size={20} /></button>
            <button
              className={`sb-icon${open ? " on" : ""}`}
              aria-label="Settings"
              title="Settings"
              onClick={() => {
                setPanel(null);
                setOpen((o) => !o);
              }}
            >
              <Settings size={20} />
            </button>

            {panel && <SidePanel key={panel} kind={panel} />}

            {open && (
              <div className="sb-dropdown">
                <button className="sb-item" onClick={() => { setOpen(false); navigate("/account/settings"); }}>
                  <Settings size={18} /> All Settings
                </button>
                <button className="sb-item disabled" disabled title="Coming soon">
                  <SlidersHorizontal size={18} /> Customize Sidebar <em>Soon</em>
                </button>
                <button className="sb-item disabled" disabled title="Coming soon">
                  <Contrast size={18} /> Light UI <em>Soon</em>
                </button>
                <button className="sb-item" onClick={() => { setCollapsed((c) => !c); setOpen(false); }}>
                  {collapsed ? <PanelLeft size={18} /> : <ArrowLeftToLine size={18} />}
                  {collapsed ? "Expand" : "Collapse"}
                </button>
                <button className="sb-item disabled" disabled title="Coming soon">
                  <HelpCircle size={18} /> Help &amp; Support <em>Soon</em>
                </button>
                <button className="sb-item" onClick={logout}>
                  <LogOut size={18} /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}