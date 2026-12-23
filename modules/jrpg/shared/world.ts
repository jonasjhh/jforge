import { type Gear, type Library } from "@jforge/rules/core";

// jrpg's rules on gear tiers. The world's content (enemies, gear) is in
// the catalogue (@jforge/content/catalogue/world.ts); jrpg picks it in
// @jforge/content/jrpg.

/** Better finds deeper in: each tier adds half again to what gear adds. */
export const GEAR_TIERS = ["", "Fine", "Superior", "Masterwork"] as const;
export const tierId = (id: string, tier: number) =>
  tier > 0 ? `${id}+${tier}` : id;

/** The tier in a piece's id: 0 for a plain one. */
export const gearTier = (id: string) => Number(/\+(\d)$/.exec(id)?.[1] ?? 0);

/** What each tier adds to a shield's block chance, and the most it gets. */
const TIER_BLOCK = 0.05;
const MAX_BLOCK = 0.75;

/**
 * `gear` at a tier: its additions grow, its multipliers stay, a shield
 * blocks more.
 */
export function atTier(gear: Gear, tier: number): Gear {
  if (tier <= 0) return gear;
  const name = `${GEAR_TIERS[tier]} ${gear.name}`;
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

/**
 * The library a run plays with: `library` with every piece of gear at
 * every tier. How the enemies grow with levels is in growth.ts.
 */
export function withGearTiers(library: Library): Library {
  return {
    ...library,
    gear: GEAR_TIERS.flatMap((_, tier) =>
      library.gear.map((g) => atTier(g, tier)),
    ),
  };
}
