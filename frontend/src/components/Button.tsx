import type { ReactNode } from "react";

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
}

export function Button({ onClick, children }: ButtonProps) {
  return (
    <button
      className="text-white bg-[#CEAE82] w-full max-w-100 h-15 rounded-2xl"
      onClick={onClick}
    >
      {children}
    </button>
  );
} 