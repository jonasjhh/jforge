import { type Gear, type Library } from "@jforge/rules/core";
import { mapTier } from "./scaling";

// jrpg's rules on gear tiers. The world's content (enemies, gear) is in
// the catalogue (@jforge/content/catalogue/world.ts); jrpg picks it in
// @jforge/content/jrpg.

/**
 * Better finds deeper in: each tier adds half again to what gear adds. The
 * tiers go on past the last name: Masterwork +1, Masterwork +2...
 */
const TIER_NAMES = ["", "Fine", "Superior", "Masterwork"] as const;
const BEST_NAMED = TIER_NAMES.length - 1;
const tierName = (tier: number) =>
  TIER_NAMES[tier] ?? `${TIER_NAMES[BEST_NAMED]} +${tier - BEST_NAMED}`;
export const tierId = (id: string, tier: number) =>
  tier > 0 ? `${id}+${tier}` : id;

/** The tier in a piece's id: 0 for a plain one. */
export const gearTier = (id: string) => Number(/\+(\d+)$/.exec(id)?.[1] ?? 0);

/** The plain piece's id of a piece at any tier. */
export const plainId = (id: string) => id.replace(/\+\d+$/, "");

/** What each tier adds to a shield's block chance, and the most it gets. */
const TIER_BLOCK = 0.05;
const MAX_BLOCK = 0.75;

/**
 * `gear` at a tier: its additions grow, its multipliers stay, a shield
 * blocks more.
 */
export function atTier(gear: Gear, tier: number): Gear {
  if (tier <= 0) return gear;
  const name = `${tierName(tier)} ${gear.name}`;
  return {
    ...gear,
    id: tierId(gear.id, tier),
    name,
    bonuses: gear.bonuses.map((b) =>
      b.op === "add" && b.value > 0
        ? { ...b, value: Math.round(b.value * (1 + tier / 2)) }
        : b,
    ),
    ...(gear.block
      ? { block: Math.min(MAX_BLOCK, gear.block + TIER_BLOCK * tier) }
      : {}),
    ...(gear.weapon
      ? { weapon: { ...gear.weapon, id: tierId(gear.id, tier), name } }
      : {}),
  };
}

/** The best tier a map can offer above its own, with luck. */
export const TIER_LUCK = 2;

/**
 * The library a run plays with on a map: every piece of gear plain and at
 * the tiers found there, and the pieces of `kept` ids at theirs. The tiers
 * have no end, so the library holds only those in use.
 */
export function withGearTiers(
  library: Library,
  depth: number,
  kept: string[] = [],
): Library {
  const plain = library.gear.filter((g) => gearTier(g.id) === 0);
  const here = Array.from({ length: TIER_LUCK + 1 }, (_, i) =>
    plain.map((g) => tierId(g.id, mapTier(depth) + i)),
  ).flat();
  const wanted = new Set([...plain.map((g) => g.id), ...here, ...kept]);
  return {
    ...library,
    gear: [...wanted].flatMap((id) => {
      const gear = plain.find((g) => g.id === plainId(id));
      return gear ? [atTier(gear, gearTier(id))] : [];
    }),
  };
}
