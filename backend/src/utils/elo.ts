export const DEFAULT_RATING = 1200;
export const MIN_RATING = 100;
export const PROVISIONAL_GAMES = 20;

export function getKFactor(gamesPlayed: number, rating: number): number {
    if (gamesPlayed < PROVISIONAL_GAMES) return 40;
    if (rating >= 2400) return 10;
    return 20;
}

export function expectedScore(rating: number, opponentRating: number): number {
    return 1 / (1 + 10 ** ((opponentRating - rating) / 400));
}
 
export function ratingDelta(
    rating: number,
    opponentRating: number,
    score: number,
    gamesPlayed: number
): number {
    const k = getKFactor(gamesPlayed, rating);
    const delta = Math.round(k * (score - expectedScore(rating, opponentRating)));
    return Math.max(delta, MIN_RATING - rating);
}
