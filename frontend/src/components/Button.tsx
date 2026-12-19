import type { CSSProperties, ReactNode } from "react";

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
  variant?: "primary" | "danger";
  color?: string;
}

const styles: Record<"primary" | "danger", CSSProperties> = {
  primary: { background: "#01C353", color: "#07130C" },
  danger: { background: "#DC2626", color: "#FFFFFF" },
};

export function Button({ onClick, children, variant = "primary", color = "" }: ButtonProps) {
  return (
    <button
      className={`btn ${color}`}
      style={{
        width: "100%",
        maxWidth: "12.5rem",
        height: "2.5rem",
        border: 0,
        borderRadius: "1rem",
        fontWeight: 700,
        cursor: "pointer",
        ...styles[variant],
      }}
      onClick={onClick}
    >
      {children}
    </button>
  );
}