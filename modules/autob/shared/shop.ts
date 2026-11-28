import { MAX_LEVEL } from "./economy";
import { TIERS, copiesIn } from "./units";

// The shop offers SHOP_SIZE units each round. Which cost tiers turn up
// depends on the level; every character has a limited number of copies,
// shared by every roll, so buying many of one makes it rarer. The house
// draws its teams the same way from a pool of its own (opponents.ts).

export const SHOP_SIZE = 5;
export const BENCH_SIZE = 9;
/** Chance in percent of each tier (1, 2, 3) turning up, by level. */
export const SHOP_ODDS: readonly (readonly number[])[] = [
  [100, 0, 0],
  [100, 0, 0],
  [75, 25, 0],
  [55, 35, 10],
  [45, 40, 15],
  [30, 45, 25],
  [20, 45, 35],
  [15, 40, 45],
  [10, 35, 55],
  [5, 30, 65],
];
/** Copies of each character of a tier in the pool. */
export const POOL_COPIES = [18, 15, 12] as const;

/** Copies left of each character, by character id. */
export type Pool = Record<string, number>;

export function fullPool(tiers: Record<string, number>): Pool {
  return Object.fromEntries(
    Object.entries(tiers).map(([id, tier]) => [id, POOL_COPIES[tier - 1]!]),
  );
}

/** The pool with a unit's copies taken out (-1) or put back (+1). */
export function returnToPool(
  pool: Pool,
  characterId: string,
  stars: number,
  sign: 1 | -1 = 1,
): Pool {
  return {
    ...pool,
    [characterId]: (pool[characterId] ?? 0) + sign * copiesIn(stars),
  };
}

function tierFor(level: number, roll: number): number {
  const odds = SHOP_ODDS[Math.min(level, MAX_LEVEL) - 1]!;
  let left = roll * 100;
  for (let tier = 1; tier <= TIERS; tier++) {
    left -= odds[tier - 1]!;
    if (left < 0) return tier;
  }
  return 1;
}

/**
 * One draw from `pool`: a tier by the level's odds, then a character of
 * that tier weighted by its copies left. A tier with none left gives way
 * to the nearest cheaper one, then dearer; an empty pool gives null.
 */
export function drawFromPool(
  pool: Pool,
  tiers: Record<string, number>,
  level: number,
  random: () => number,
): string | null {
  const ofTier = (tier: number) =>
    Object.keys(tiers).filter((id) => tiers[id] === tier && pool[id]! > 0);
  const wanted = tierFor(level, random());
  const order = Array.from({ length: TIERS }, (_, i) => i + 1).sort(
    (a, b) =>
      Math.abs(a - wanted) - Math.abs(b - wanted) ||
      (a < wanted ? -1 : 1) - (b < wanted ? -1 : 1),
  );
  const tier = order.find((t) => ofTier(t).length > 0);
  const pick = random();
  if (tier === undefined) return null;
  const characters = ofTier(tier);
  const total = characters.reduce((sum, id) => sum + pool[id]!, 0);
  let left = pick * total;
  for (const id of characters) {
    left -= pool[id]!;
    if (left < 0) return id;
  }
  return characters[characters.length - 1]!;
}

/** A new shop: SHOP_SIZE draws from the pool (see drawFromPool). */
export function rollShop(
  pool: Pool,
  tiers: Record<string, number>,
  level: number,
  random: () => number,
): (string | null)[] {
  return Array.from({ length: SHOP_SIZE }, () =>
    drawFromPool(pool, tiers, level, random),
  );
}
