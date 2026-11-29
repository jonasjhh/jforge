import { type Creature, type Skill } from "@jforge/rules/core";
import { grimoire, claws } from "./weapons";

// The Warlock: its skills, then the class as a creature, and what it summons.

/** Warlock: shadow damage that heals the Warlock by half of it. */
export const drain: Skill = {
  id: "drain",
  name: "Drain",
  category: "spell",
  description:
    "Shadow damage to one enemy; heals you by half the damage dealt.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "shadow",
    power: 1,
    drain: 0.5,
  },
};

export const curse: Skill = {
  id: "curse",
  name: "Curse",
  category: "spell",
  description: "Shadow damage over time on one enemy.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "cursed",
      name: "Cursed",
      effect: "damage",
      harmful: true,
      damageType: "shadow",
      stat: "magic",
      power: 0.3,
      interval: 30,
      ticks: 5,
    },
  },
};

/**
 * Warlock: gives up its Imp, healing by the HP the Imp had left and
 * gaining a strong magic boost for a while.
 */
export const sacrifice: Skill = {
  id: "sacrifice",
  name: "Sacrifice",
  category: "spell",
  description:
    "Gives up your Imp: you heal by the HP it had left and your magic rises (x1.5) for a while.",
  mpCost: 0,
  target: "ally",
  area: "single",
  notSelf: true,
  effect: {
    type: "sacrifice",
    modifier: {
      name: "Dark Pact",
      stat: "magic",
      op: "mul",
      value: 1.5,
      duration: 150,
      harmful: false,
    },
  },
};

/** Warlock: a heavy shadow bolt paid for with the Warlock's own HP. */
export const bloodBolt: Skill = {
  id: "blood-bolt",
  name: "Blood Bolt",
  category: "spell",
  description: "Heavy shadow damage to one enemy, paid for with 15 of your HP.",
  mpCost: 0,
  hpCost: 15,
  target: "enemy",
  area: "single",
  effect: { type: "damage", kind: "magical", element: "shadow", power: 2 },
};

/** Imp: a small ranged fire spell. */
export const firebolt: Skill = {
  id: "firebolt",
  name: "Firebolt",
  category: "spell",
  description: "Fire damage to one exposed enemy, in any column.",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "damage", kind: "magical", element: "fire", power: 1 },
};

/** Summoned by the Warlock; controlled by the player like a party member. */
export const imp: Creature = {
  id: "imp",
  name: "Imp",
  stats: {
    maxHp: 30,
    maxMp: 12,
    attack: 12,
    magic: 12,
    defence: 6,
    spirit: 8,
    speed: 14,
  },
  weapon: claws,
  skills: [firebolt],
  traits: ["demon"],
};

/** Warlock: summons an Imp into an empty cell; replaces the old one. */
export const summonImp: Skill = {
  id: "skill-summon-imp",
  name: "Summon Imp",
  category: "spell",
  description:
    "Summons an Imp you control into an empty cell on your side. Replaces your current Imp.",
  mpCost: 6,
  hpCost: 10,
  target: "any",
  area: "single",
  effect: { type: "summon", creature: imp },
};

/**
 * Dark caster that spends its own HP: Blood Bolt costs HP, Drain wins it
 * back, and it can summon an Imp to fight alongside the party.
 */
export const warlock: Creature = {
  id: "warlock",
  name: "Warlock",
  stats: {
    maxHp: 85,
    maxMp: 36,
    attack: 8,
    magic: 20,
    defence: 9,
    spirit: 14,
    speed: 10,
  },
  weapon: grimoire,
  skills: [drain, bloodBolt, summonImp, curse, sacrifice],
  preferredRow: 2,
};
