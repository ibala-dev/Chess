import type { ReactNode } from "react";

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
  color?: string;
  textColor?: string;
}

export function Button({ onClick, children, color = "bg-[#22D65B] hover:bg-[#3BE876]" }: ButtonProps) {
  return (
    <button
      className={`w-full max-w-50 h-10 rounded-2xl font-semibold text-[#07130c] cursor-pointer transition-colors ${color}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}