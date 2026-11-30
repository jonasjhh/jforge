import type { Archetype, Creature, Skill } from "@jforge/rules/core";
import { summonFromStarter } from "./classes";
import { bow } from "./starter";

// The Ranger, a third-level class from the Archer and the Hunter: a
// back-row bowman who sets up kills. Hunter's Mark makes one foe take far
// more from everyone, Piercing Arrow runs down a whole column, and its
// Falcon dives at the enemy from any row.

/** Ranger: marks one foe, which then takes x1.5 from everyone. */
export const huntersMark: Skill = {
  id: "hunters-mark",
  name: "Hunter's Mark",
  category: "skill",
  description:
    "Marks one enemy you can see, even behind cover: it takes x1.5 damage of every type for a long while.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  ignoreCover: true,
  effect: {
    type: "status",
    status: {
      id: "hunters-mark",
      name: "Hunter's Mark",
      effect: "expose",
      harmful: true,
      stat: "attack",
      power: 0,
      interval: 300,
      ticks: 1,
      taken: 1.5,
    },
  },
};

/** Ranger: an arrow through every enemy in a column. */
export const piercingArrow: Skill = {
  id: "piercing-arrow",
  name: "Piercing Arrow",
  category: "skill",
  description:
    "An arrow through the whole column of the enemy you shoot, front to back (x0.8 on each).",
  mpCost: 7,
  target: "enemy",
  area: "column",
  effect: { type: "strike", power: 0.8 },
};

/** Talons in the air: melee from any row, unscaled by rows. */
const talons = {
  id: "talons",
  name: "Talons",
  columns: 1,
  depth: 1,
  damageType: "pierce",
  kind: "melee",
  flying: true,
  natural: true,
} as const;

/** The Ranger's Falcon: fast and fierce, but it falls to a single blow. */
export const falcon: Creature = {
  id: "falcon",
  name: "Falcon",
  stats: {
    maxHp: 18,
    maxMp: 0,
    attack: 22,
    magic: 0,
    defence: 3,
    spirit: 3,
    speed: 18,
  },
  weapon: talons,
  skills: [],
  traits: ["beast"],
  preferredRow: 1,
};

/** Ranger: calls its Falcon into an empty cell; replaces the old one. */
export const releaseFalcon: Skill = {
  id: "release-falcon",
  name: "Release Falcon",
  category: "skill",
  description:
    "Releases a Falcon you control into an empty cell on your side: little HP, but it strikes hard in melee from any row. Replaces your current Falcon.",
  mpCost: 8,
  target: "any",
  area: "single",
  effect: {
    type: "summon",
    creature: falcon,
    source: { archetypeId: "summon-falcon" },
  },
};

/** The Ranger's skills. */
export const RANGER_SKILLS = [huntersMark, piercingArrow, releaseFalcon];

/** The Falcon as a summon type, for char to show and compile. */
export function falconSummon(): Archetype {
  return summonFromStarter(falcon);
}

/**
 * The Ranger: near the Archer and the Hunter, a little sturdier and with
 * more MP for its marks and its Falcon.
 */
export function ranger(): Archetype {
  return {
    id: "class-ranger",
    name: "Ranger",
    kind: "class",
    portrait: "ranger",
    baseStats: {
      maxHp: 92,
      maxMp: 30,
      attack: 19,
      magic: 8,
      defence: 9,
      spirit: 9,
      speed: 13,
    },
    weapon: {
      ...structuredClone(bow),
      id: "class-ranger-weapon",
      name: "Longbow",
    },
    proficiencies: ["bow", "crossbow", "dagger", "leather"],
    skills: RANGER_SKILLS.map((s) => s.id),
    traits: [],
    resistances: {},
    preferredRow: 2,
    comesFrom: ["class-archer", "class-hunter"],
  };
}
