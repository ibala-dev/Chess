export type LessonStep = {
  fen: string;
  instruction: string;
  from: string;
  to: string;
  hint?: string;
};

export type Lesson = {
  id: string;
  title: string;
  summary: string;
  steps: LessonStep[];
};

export const lessons: Lesson[] = [
  {
    id: "knight",
    title: "How the knight moves",
    summary: "The knight jumps in an L shape and is the only piece that can jump over others.",
    steps: [
      {
        fen: "8/8/8/8/3N4/8/8/4K2k w - - 0 1",
        instruction: "The knight moves two squares in one direction and one square sideways. Move it from d4 to f5.",
        from: "d4",
        to: "f5",
        hint: "Two squares right, one square up.",
      },
      {
        fen: "8/8/8/5N2/8/8/8/4K2k w - - 0 1",
        instruction: "Now jump from f5 to g7.",
        from: "f5",
        to: "g7",
        hint: "One square right, two squares up.",
      },
      {
        fen: "8/6p1/8/5N2/8/8/8/4K2k w - - 0 1",
        instruction: "A knight captures the piece on the square it lands on. Capture the pawn on g7.",
        from: "f5",
        to: "g7",
      },
    ],
  },
  {
    id: "back-rank-mate",
    title: "Back-rank checkmate",
    summary: "A king stuck behind its own pawns can be mated by a rook on the back rank.",
    steps: [
      {
        fen: "6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1",
        instruction: "Black's king is boxed in by its own pawns. Checkmate it with the rook.",
        from: "a1",
        to: "a8",
        hint: "Take the rook to the 8th rank, where the king is.",
      },
    ],
  },
  {
    id: "queen-mate",
    title: "Queen and king checkmate",
    summary: "The queen is safe from capture when your king stands next to it.",
    steps: [
      {
        fen: "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1",
        instruction: "Move the queen where your king protects her and the black king has nowhere to go.",
        from: "g1",
        to: "g7",
        hint: "The queen goes up the g-file, next to the black king.",
      },
    ],
  },
];
