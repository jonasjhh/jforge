import { type Creature, type Skill } from "@jforge/rules/core";
import { staff } from "./weapons";

// The Mage: a plain arcane damage dealer, its skills, then the class as a
// creature. Arcane Blast grows with each cast in a row, Arcane Explosion
// hits an area, Mana Shield pays for blows in MP, and Evocation and Mana
// Tap refill it.

/** Mage: an arcane bolt that hits harder, and costs more, cast after cast. */
export const arcaneBlast: Skill = {
  id: "arcane-blast",
  name: "Arcane Blast",
  category: "spell",
  description:
    "Arcane damage (x0.9) to one enemy. Each cast in a row adds a charge: +25% damage and +1 MP each, up to 4. Doing anything else ends the charges.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "arcane",
    power: 0.9,
    charge: { bonus: 0.25, max: 4, cost: 1 },
  },
};

/**
 * Hits the aimed cell and the four next to it, on either side. Aimed at the
 * enemy front row, the blast crosses the line onto your own front row.
 */
export const arcaneExplosion: Skill = {
  id: "arcane-explosion",
  name: "Arcane Explosion",
  category: "spell",
  description:
    "Arcane damage (x1.0) on a plus-shaped area. Mind your own front line.",
  mpCost: 11,
  target: "any",
  area: "plus",
  effect: { type: "damage", kind: "magical", element: "arcane", power: 1 },
};

/** Mage: for a while, blows drain its MP instead of its HP. */
export const manaShield: Skill = {
  id: "mana-shield",
  name: "Mana Shield",
  category: "spell",
  description:
    "For a while, damage drains your MP instead of your HP: 1 MP per 2 damage. Once MP runs out, HP takes the rest.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "manaShield",
      name: "Mana Shield",
      effect: "manaShield",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 300,
      ticks: 1,
    },
  },
};

/** Mage: spends its turn gathering MP. */
export const evocation: Skill = {
  id: "evocation",
  name: "Evocation",
  category: "spell",
  description: "Spend your turn gathering magic: regain 25 MP.",
  mpCost: 0,
  target: "self",
  area: "single",
  effect: { type: "restoreMp", amount: 25 },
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
  skills: [arcaneBlast, manaShield, evocation, arcaneExplosion, manaTap],
  preferredRow: 2,
};
