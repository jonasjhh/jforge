import { describe, expect, it } from "vitest";
import {
  battleGold,
  battleXp,
  mapLevel,
  mapTier,
  priceLevel,
  toughness,
  xpShare,
} from "../scaling";

const MAPS = Array.from({ length: 200 }, (_, i) => i + 1);

describe("the rules of scale", () => {
  it.each([
    [1, 1, 0],
    [3, 5, 2],
    [5, 9, 3],
    [9, 13, 4],
    [50, 54, 12],
    [96, 100, 21],
    [200, 204, 42],
  ])(
    "given map %i, when it is looked up, then its level is %i and its gear tier %i",
    (depth, level, tier) => {
      const found = [mapLevel(depth), mapTier(depth)];

      expect(found).toEqual([level, tier]);
    },
  );

  it("given two hundred maps, when their toughness is compared, then from the second on each is harder than the last", () => {
    const steps = MAPS.slice(1, -1).map((d) => toughness(d + 1) - toughness(d));

    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(toughness(1)).toBe(1);
    expect(toughness(2)).toBeLessThan(1);
  });

  it("given a map's typical battles, when their experience is added up, then it pays the levels to the next map", () => {
    // Weights 0.6 x 5, 1 x 3 and 1.5 x 2 make the typical 9.
    const paid = (depth: number) =>
      5 * battleXp(depth, "easy") +
      3 * battleXp(depth, "normal") +
      2 * battleXp(depth, "hard");

    const sums = [paid(1), paid(50)];

    // Levels 1 and 2 on the first map; level 54 on the fiftieth.
    expect(sums[0]).toBeCloseTo(100 + 200);
    expect(sums[1]).toBeCloseTo(5400);
  });

  it.each([
    ["at the map's level", 54, 1],
    ["at the next map's", 55, 1],
    ["three past that", 58, 0.7],
    ["thirteen past that", 68, 0],
    ["four behind", 50, 1.4],
    ["far behind", 10, 2],
  ])(
    "given a member %s on map 50, when a battle is won, then their share of its experience is right",
    (_, level, share) => {
      const gained = xpShare(level, 50);

      expect(gained).toBeCloseTo(share);
    },
  );

  it("given maps ever deeper, when a battle's gold is set against prices, then it always buys as much", () => {
    const worth = MAPS.map((d) => battleGold(d, "normal") / priceLevel(d));

    expect(new Set(worth)).toEqual(new Set([30]));
  });
});
