import { type Creature, type Skill } from "@jforge/rules/core";
import { blessedBlade } from "./weapons";

// The Paladin: its skills, then the class as a creature.

/** Warlock: shadow damage over time on one enemy. */
/** Paladin: one ally deals more damage and takes less for a while. */
export const blessing: Skill = {
  id: "blessing",
  name: "Blessing",
  category: "spell",
  description:
    "Bless an ally: it deals x1.2 damage and takes x0.8 for a while.",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "blessing",
      name: "Blessing",
      effect: "bless",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/** Paladin: a strike that heals its most-hurt ally by half the damage. */
export const judgment: Skill = {
  id: "judgment",
  name: "Judgment",
  category: "skill",
  description:
    "A weapon strike; the most-hurt ally heals half the damage dealt.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, mend: 0.5 },
};

/** Paladin: holy damage over time on a plus of enemies. */
export const consecrate: Skill = {
  id: "consecrate",
  name: "Consecrate",
  category: "spell",
  description: "Holy damage over time on an enemy and those beside it.",
  mpCost: 10,
  target: "enemy",
  area: "plus",
  effect: {
    type: "status",
    status: {
      id: "consecrated",
      name: "Consecrated",
      effect: "damage",
      harmful: true,
      damageType: "holy",
      stat: "magic",
      power: 0.25,
      interval: 30,
      ticks: 4,
    },
  },
};

/** Paladin: a shield that absorbs damage before HP. */
export const aegis: Skill = {
  id: "aegis",
  name: "Aegis",
  category: "spell",
  description:
    "Shields one ally: absorbs damage (2 x your magic) before HP, for a while.",
  mpCost: 8,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "aegis",
      name: "Aegis",
      effect: "shield",
      harmful: false,
      stat: "magic",
      power: 2,
      interval: 150,
      ticks: 1,
    },
  },
};

/** Paladin: for a while, the ally can't be knocked out. */
export const lastRites: Skill = {
  id: "last-rites",
  name: "Last Rites",
  category: "spell",
  description:
    "For a while, one ally can't be knocked out: a lethal blow leaves 1 HP.",
  mpCost: 12,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "last-rites",
      name: "Last Rites",
      effect: "lifeline",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 120,
      ticks: 1,
    },
  },
};

/**
 * Holy warrior: fights in front with a holy blade and protects allies
 * before harm lands, with shields (Aegis) and a lifeline against knockouts
 * (Last Rites).
 */
export const paladin: Creature = {
  id: "paladin",
  name: "Paladin",
  stats: {
    maxHp: 115,
    maxMp: 24,
    attack: 18,
    magic: 14,
    defence: 20,
    spirit: 16,
    speed: 9,
  },
  weapon: blessedBlade,
  skills: [aegis, lastRites, consecrate, judgment, blessing],
  preferredRow: 0,
};
