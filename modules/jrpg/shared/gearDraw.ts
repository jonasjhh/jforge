import type { Gear, Library } from "@jforge/rules/core";
import { basicGear } from "@jforge/content/catalogue";
import { mapTier } from "./scaling";
import { TIER_LUCK, gearTier, tierId } from "./world";

// Drawing gear for finds and shops.

/**
 * The gear to draw from: stored at several tiers, so only the plain pieces,
 * without the basic gear heroes set out in.
 */
export function plainGear(library: Library): Gear[] {
  const basic = new Set(basicGear().map((g) => g.id));
  return library.gear.filter((g) => gearTier(g.id) === 0 && !basic.has(g.id));
}

/** One of `pieces` at the tier of the map at `depth`, or better with luck. */
export function drawGear(
  library: Library,
  pieces: Gear[],
  depth: number,
  random: () => number,
): string {
  const base = pieces[Math.floor(random() * pieces.length)]!.id;
  const luck = random();
  const tier = mapTier(depth) + (luck < 0.7 ? 0 : luck < 0.95 ? 1 : TIER_LUCK);
  const id = tierId(base, tier);
  return library.gear.some((g) => g.id === id) ? id : base;
}
