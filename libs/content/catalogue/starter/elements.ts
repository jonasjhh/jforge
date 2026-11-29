import { type Skill } from "@jforge/rules/core";

// The elemental spells: fire, cold and lightning. Once the Mage's, now the
// Elementalist's (catalogue/elementalist.ts); some of the world's enemies
// cast them too.

/**
 * Hits the aimed cell and the four next to it, on either side. Aimed at the
 * enemy front row, the blast crosses the line onto your own front row.
 */
export const fireball: Skill = {
  id: "fireball",
  name: "Fireball",
  category: "spell",
  description: "Burns a plus-shaped area. Mind your own front line.",
  mpCost: 12,
  target: "any",
  area: "plus",
  effect: { type: "damage", kind: "magical", element: "fire", power: 1.2 },
};

/** Elementalist: a bolt of lightning through the target and the unit behind it. */
export const lightningBolt: Skill = {
  id: "lightning-bolt",
  name: "Lightning Bolt",
  category: "spell",
  description:
    "Lightning (x0.9) through one enemy and the unit right behind it.",
  mpCost: 10,
  target: "enemy",
  area: "line",
  effect: {
    type: "damage",
    kind: "magical",
    element: "lightning",
    power: 0.9,
  },
};

/** Elementalist: a shard of ice at one enemy, which slows it a little. */
export const frostLance: Skill = {
  id: "frost-lance",
  name: "Frost Lance",
  category: "spell",
  description:
    "Cold damage (x1.1) to one enemy, which is chilled: speed x0.85 for a short while.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "cold",
    power: 1.1,
    chill: true,
  },
};
