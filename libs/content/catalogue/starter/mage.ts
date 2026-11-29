import { type Creature, type Skill } from "@jforge/rules/core";
import { staff } from "./weapons";

// The Mage: its skills, then the class as a creature.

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

/**
 * Fireball's big brother: a 3x3 blast that lands after a delay. Everyone in
 * the zone at impact is hit, so allies can step out while it falls.
 */
export const meteor: Skill = {
  id: "meteor",
  name: "Meteor",
  category: "spell",
  description: "After a delay, crushes a 3x3 area. Clear the zone in time.",
  mpCost: 24,
  target: "any",
  area: "square",
  effect: { type: "damage", kind: "magical", element: "fire", power: 2 },
  castTime: 60,
};

/** Mage: a bolt of lightning through the target and the unit behind it. */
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

/** Mage: a shard of ice at one enemy, which slows it a little. */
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

/** Mage: turns its own life into MP, to keep the big spells coming. */
export const manaTap: Skill = {
  id: "mana-tap",
  name: "Mana Tap",
  category: "spell",
  description: "Pay 10 HP to regain 15 MP.",
  mpCost: 0,
  hpCost: 10,
  target: "self",
  area: "single",
  effect: { type: "restoreMp", amount: 15 },
};

export const mage: Creature = {
  id: "mage",
  name: "Mage",
  stats: {
    maxHp: 70,
    maxMp: 60,
    attack: 6,
    magic: 24,
    defence: 6,
    spirit: 18,
    speed: 9,
  },
  weapon: staff,
  skills: [fireball, meteor, lightningBolt, manaTap, frostLance],
  preferredRow: 2,
};
