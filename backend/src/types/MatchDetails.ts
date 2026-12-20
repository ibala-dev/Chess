export type MatchResult = "WHITE_WIN" | "BLACK_WIN" | "DRAW";

export interface MatchDetails {
    gameId: string;
    whitePlayerId: string;
    blackPlayerId: string;
    minutes: number;
    result: MatchResult;
}