export type MatchResult = "WHITE_WIN" | "BLACK_WIN" | "DRAW";

export interface MatchDetails {
    gameId: string;
    whitePlayerId: string;
    blackPlayerId: string;
    whiteName?: string | null;
    blackName?: string | null;
    minutes: number;
    result: MatchResult;
}