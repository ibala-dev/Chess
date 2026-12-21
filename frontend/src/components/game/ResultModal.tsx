import { useEffect, useState } from "react";
import { Timer, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { RatingInfo } from "../../hooks/useChessGame";
import { RatingChange } from "./RatingChange";

const reasonText: Record<string, string> = {
  checkmate: "By Checkmate",
  timeout: "On Time",
  resignation: "By Resignation",
  abandoned: "Opponent Left",
  stalemate: "By Stalemate",
  repetition: "By Repetition",
  "insufficient material": "Insufficient Material",
  "fifty-move rule": "Fifty-Move Rule",
};

type Props = {
  winner: string;
  reason: string;
  rating: RatingInfo | null;
  minutes: number;
  profileLink?: string;
  onNewGame: () => void;
  onClose: () => void;
};

export function ResultModal({ winner, reason, rating, minutes, profileLink, onNewGame, onClose }: Props) {
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setGaveUp(true), 5000);
    return () => clearTimeout(id);
  }, []);

  const title = winner === "draw" ? "Draw" : winner === "white" ? "White Won" : "Black Won";

  return (
    <div className="result-overlay">
      <div className="result-modal">
        <button className="result-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
        <h2 className="result-modal-title">{title}</h2>
        <p className="result-modal-reason">{reasonText[reason] ?? ""}</p>

        <div className="result-stat">
          <Timer size={34} className="result-stat-icon" />
          {rating ? (
            <RatingChange info={rating} />
          ) : gaveUp ? (
            <span className="rating-label">Unrated game</span>
          ) : (
            <div className="rating-change">
              <span className="rating-number rating-loading">----</span>
              <span className="rating-label">Rating</span>
            </div>
          )}
        </div>

        <button className="result-btn primary" onClick={onNewGame}>
          New {minutes} min
        </button>
        {profileLink && (
          <Link to={profileLink} className="result-btn secondary">
            View profile
          </Link>
        )}
      </div>
    </div>
  );
}