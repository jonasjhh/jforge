import type { Unit } from "./types";

// A thrown strike (the Scout's Throwing Knife) reaches as a bow does: any
// column, the front-most unit in each, and melee rows don't scale it. It
// still deals the weapon's own damage type.

/** `unit` as it reaches with a thrown strike: its weapon as a ranged one. */
export function thrown(unit: Unit): Unit {
  return {
    ...unit,
    weapon: { ...unit.weapon, columns: "any", depth: 1, kind: "ranged" },
  };
}
