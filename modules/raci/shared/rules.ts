// The numbers of the rules (docs/raci.md), each as a function that holds for
// any number of players.

export const ROUNDS = 6;
export const MIN_PLAYERS = 2;
export const MIN_DISTANCE = 3;
export const MAX_DISTANCE = 10;
export const SUDDEN_DEATH_START = 5;
export const BOUNTY_STEP = 3;

const WINNER_POINTS = 7;
const GAMBLE_DISTANCE = 8;
const JACKPOT_DISTANCE = 10;

export interface Putt {
  distance: number;
  hit: boolean;
}

/** The loser of duel n gets n points. */
export const loserPoints = (duel: number) => duel;

/** 7, or with more than seven players one more than the last loser gets. */
export const winnerPoints = (players: number) =>
  Math.max(WINNER_POINTS, players);

/** The handicap of a place (1 is the lead): −1 m, and half a metre more for
 * each place below. */
const placeHandicap = (place: number) => -1 + (place - 1) * 0.5;

/** Each player's handicap from the totals before the round. Tied players
 * share the average of the places they take up. */
export function handicaps(totals: number[]): number[] {
  return totals.map((total) => {
    const first = totals.filter((t) => t > total).length + 1;
    const last = first + totals.filter((t) => t === total).length - 1;
    return (placeHandicap(first) + placeHandicap(last)) / 2;
  });
}

/** Where a player throws from to gamble. */
export const gambleDistance = (handicap: number) =>
  Math.max(0, GAMBLE_DISTANCE - handicap);

/** Where a player throws from for the jackpot. */
export const jackpotDistance = (handicap: number) =>
  Math.max(0, JACKPOT_DISTANCE - handicap);

/** The distance a putt counts as. Rounded so that 7.1 + 0.25 is 7.35, and
 * equal distances are equal. */
export const countingDistance = (distance: number, handicap: number) =>
  Math.round((distance + handicap) * 1000) / 1000;

/** Whether the challenger wins: a hit beats a miss, then the longest
 * counting distance wins, and the challenger wins a tie. */
export function challengerWins(
  challenger: Putt,
  challengerHandicap: number,
  opponent: Putt,
  opponentHandicap: number,
): boolean {
  if (challenger.hit !== opponent.hit) return challenger.hit;
  return (
    countingDistance(challenger.distance, challengerHandicap) >=
    countingDistance(opponent.distance, opponentHandicap)
  );
}
