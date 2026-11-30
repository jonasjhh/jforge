import type { Archetype, Skill } from "@jforge/rules/core";
import { spear } from "./starter";

// The Dragoon, a third-level class from the Spearman and the Duelist: a
// front-line lancer with a dragon's fury. Lancet keeps its MP up, Dragon
// Breath burns through two foes, and its signature, Dragon Roar, cows the
// whole enemy front row.

/** Dragoon: a thrust that takes MP from the target. */
export const lancet: Skill = {
  id: "lancet",
  name: "Lancet",
  category: "skill",
  description:
    "A lance thrust (x1.0) that steals up to 5 MP from its target if it survives.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.0, stealMp: 5 },
};

/** Dragoon: dragon fire through the lance, through two foes. */
export const dragonBreath: Skill = {
  id: "dragon-breath",
  name: "Dragon Breath",
  category: "skill",
  description:
    "Dragon fire through the lance: fire x1.1 on the target and the unit behind it.",
  mpCost: 7,
  target: "enemy",
  area: "line",
  effect: { type: "strike", power: 1.1, element: "fire" },
};

/**
 * Its signature: a roar at the enemy front row. Each foe there deals less
 * for a while and loses some of its turn gauge.
 */
export const dragonRoar: Skill = {
  id: "dragon-roar",
  name: "Dragon Roar",
  category: "skill",
  description:
    "A roar at the whole enemy front row: each foe deals x0.8 for 300 and loses 15% of its turn gauge.",
  mpCost: 7,
  target: "enemy",
  area: "row",
  frontRow: true,
  effect: {
    type: "status",
    status: {
      id: "cowed",
      name: "Cowed",
      effect: "weaken",
      harmful: true,
      stat: "attack",
      power: 0,
      interval: 300,
      ticks: 1,
      dealt: 0.8,
    },
    stagger: 0.15,
  },
};

/** The Dragoon's skills. */
export const DRAGOON_SKILLS = [lancet, dragonBreath, dragonRoar];

/**
 * The Dragoon: between the Spearman's reach and the Duelist's speed,
 * sturdy enough for the front row.
 */
export function dragoon(): Archetype {
  return {
    id: "class-dragoon",
    name: "Dragoon",
    kind: "class",
    portrait: "dragoon",
    baseStats: {
      maxHp: 110,
      maxMp: 30,
      attack: 22,
      magic: 4,
      defence: 14,
      spirit: 9,
      speed: 14,
    },
    weapon: {
      ...structuredClone(spear),
      id: "class-dragoon-weapon",
      name: "Dragon Lance",
    },
    proficiencies: ["spear", "halberd", "heavy", "light"],
    skills: DRAGOON_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 0,
    comesFrom: ["class-spearman", "class-duelist"],
  };
}
