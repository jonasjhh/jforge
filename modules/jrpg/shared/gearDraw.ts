import type { Gear, Library } from "@jforge/rules/core";
import { basicGear } from "@jforge/content/catalogue";
import { GEAR_TIERS, tierId } from "./world";

// Drawing gear for finds, drops and shops.

/**
 * The gear to draw from: stored at every tier, so only the plain pieces,
 * without the basic gear heroes set out in.
 */
export function plainGear(library: Library): Gear[] {
  const basic = new Set(basicGear().map((g) => g.id));
  return library.gear.filter((g) => !/\+\d$/.test(g.id) && !basic.has(g.id));
}

/** One of `pieces` at a tier for `depth`: a tier better per depth, with luck. */
export function drawGear(
  library: Library,
  pieces: Gear[],
  depth: number,
  random: () => number,
): string {
  const base = pieces[Math.floor(random() * pieces.length)]!.id;
  const luck = random();
  const tier = Math.min(
    GEAR_TIERS.length - 1,
    depth - 1 + (luck < 0.7 ? 0 : luck < 0.95 ? 1 : 2),
  );
  const id = tierId(base, tier);
  return library.gear.some((g) => g.id === id) ? id : base;
}
