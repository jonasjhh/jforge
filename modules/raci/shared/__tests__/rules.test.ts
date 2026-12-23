import { describe, expect, it } from "vitest";
import {
  challengerWins,
  countingDistance,
  gambleDistance,
  handicaps,
  jackpotDistance,
  winnerPoints,
} from "../rules";

describe("handicaps", () => {
  it("given seven different totals, when handicaps are set, then they follow the table from −1 to +2 m", () => {
    const totals = [70, 60, 50, 40, 30, 20, 10];

    const result = handicaps(totals);

    expect(result).toEqual([-1, -0.5, 0, 0.5, 1, 1.5, 2]);
  });

  it("given players tied for places, when handicaps are set, then they share the average of those places", () => {
    const totals = [5, 9, 5, 1];

    const result = handicaps(totals);

    expect(result).toEqual([-0.25, -1, -0.25, 0.5]);
  });

  it("given more than seven players, when handicaps are set, then each place below gets half a metre more", () => {
    const totals = [9, 8, 7, 6, 5, 4, 3, 2, 1];

    const result = handicaps(totals);

    expect(result.slice(6)).toEqual([2, 2.5, 3]);
  });
});

describe("gambling distances", () => {
  it.each([
    [-1, 9, 11],
    [0, 8, 10],
    [2, 6, 8],
    [11, 0, 0],
  ])(
    "given a handicap of %d m, when gambling, then the putts are from %d and %d m",
    (handicap, gamble, jackpot) => {
      const distances = [gambleDistance(handicap), jackpotDistance(handicap)];

      expect(distances).toEqual([gamble, jackpot]);
    },
  );
});

describe("winnerPoints", () => {
  it.each([
    [2, 7],
    [7, 7],
    [8, 8],
    [12, 12],
  ])(
    "given %d players, when the round is won, then it gives %d points",
    (players, points) => {
      const result = winnerPoints(players);

      expect(result).toBe(points);
    },
  );
});

describe("challengerWins", () => {
  const hit = (distance: number) => ({ distance, hit: true });
  const miss = (distance: number) => ({ distance, hit: false });

  it.each([
    ["only the challenger hits", hit(3), 0, miss(10), 0, true],
    ["only the opponent hits", miss(10), 0, hit(3), 0, false],
    ["both hit, the challenger from further", hit(6), 0, hit(5), 0, true],
    ["both hit, the opponent from further", hit(5), 0, hit(6), 0, false],
    ["both miss, the opponent from further", miss(5), 0, miss(6), 0, false],
    ["the same distance and result", hit(5), 0, hit(5), 0, true],
    ["the same counting distance", hit(5.1), 0.25, hit(5.35), 0, true],
    ["the rules' example, 5 m +2 against 7 m −1", hit(7), -1, hit(5), 2, false],
  ])(
    "given %s, when the duel is judged, then the right one wins",
    (_, a, aHandicap, b, bHandicap, expected) => {
      const result = challengerWins(a, aHandicap, b, bHandicap);

      expect(result).toBe(expected);
    },
  );

  it("given a decimal distance, when the handicap is added, then no rounding error shows", () => {
    const result = countingDistance(7.1, 0.25);

    expect(result).toBe(7.35);
  });
});
