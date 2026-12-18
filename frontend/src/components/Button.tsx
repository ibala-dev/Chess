import type { ReactNode } from "react";

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
  color?: string;
  textColor?: string;
}

export function Button({
  onClick,
  children,
  textColor = "text-white",
}: ButtonProps) {
  return (
    <button
      className={`w-full max-w-50 h-10 rounded-2xl ${textColor}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}