import type { Archetype, Skill } from "@jforge/rules/core";
import { sword } from "./starter";

// The Spellblade, a third-level class from the Duelist and the Mage: a
// quick front-line fencer who works fire and lightning into the blade.
// Arc Slash jumps to the weakest foe nearby, Fire Shield burns whoever
// cuts at it, Blink Strike reaches any foe down a column.

/** Spellblade: a lightning cut that jumps on to the weakest foe nearby. */
export const arcSlash: Skill = {
  id: "arc-slash",
  name: "Arc Slash",
  category: "spell",
  description:
    "A cut charged with lightning (x1.0, half from attack and half from magic) that jumps to the enemy with the least HP around the target for half as much.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: {
    type: "strike",
    power: 1,
    element: "lightning",
    magicShare: 0.5,
    chain: 0.5,
  },
};

/** Spellblade: a long-lasting shield of flame that burns melee attackers. */
export const fireShield: Skill = {
  id: "fire-shield",
  name: "Fire Shield",
  category: "spell",
  description:
    "Wreathe yourself in flame for a long while: defence x1.3, and every melee attack on you burns its attacker (0.4 x your magic, fire damage).",
  mpCost: 7,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "fireShield",
      name: "Fire Shield",
      effect: "flameShield",
      harmful: false,
      damageType: "fire",
      stat: "magic",
      power: 0.4,
      interval: 300,
      ticks: 1,
      defence: 1.3,
    },
  },
};

/** Spellblade: blinks to the front of a column and strikes past cover. */
export const blinkStrike: Skill = {
  id: "blink-strike",
  name: "Blink Strike",
  category: "spell",
  description:
    "Blink to your front-row cell in an enemy's column (it must be empty) and strike that enemy (x1.1), wherever it stands in the column.",
  mpCost: 8,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.1, blink: true },
};

/** The Spellblade's skills. */
export const SPELLBLADE_SKILLS = [arcSlash, fireShield, blinkStrike];

/**
 * The Spellblade: the Duelist's speed with some of the Mage's magic, but
 * light armour and little HP; fire and lightning hurt it less.
 */
export function spellblade(): Archetype {
  return {
    id: "class-spellblade",
    name: "Spellblade",
    kind: "class",
    portrait: "spellblade",
    baseStats: {
      maxHp: 95,
      maxMp: 30,
      attack: 17,
      magic: 16,
      defence: 10,
      spirit: 10,
      speed: 14,
    },
    weapon: {
      ...structuredClone(sword),
      id: "class-spellblade-weapon",
      name: "Runeblade",
    },
    proficiencies: ["sword", "dagger", "leather"],
    passives: ["dualWield"],
    skills: SPELLBLADE_SKILLS.map((s) => s.id),
    traits: [],
    resistances: { fire: 0.75, lightning: 0.75 },
    preferredRow: 0,
    comesFrom: ["class-duelist", "class-mage"],
  };
}
