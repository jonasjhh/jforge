import type { Archetype, Skill } from "@jforge/rules/core";
import { staff } from "./starter";

// The Stormcaller, a third-level class from the Mage and the Enchanter: a
// back-row caster of lightning. Chain Lightning leaps through a crowd,
// Storm Cloud keeps striking an area, and Thunderclap rattles the enemy
// front row so its turns come later.

/** Stormcaller: lightning that jumps twice on to the weakest around. */
export const chainLightning: Skill = {
  id: "chain-lightning",
  name: "Chain Lightning",
  category: "spell",
  description:
    "Lightning on one enemy, which then jumps twice, each time to the weakest enemy next to the last one hit that it hasn't hit yet, at x0.6.",
  mpCost: 9,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "lightning",
    power: 1,
    chain: 0.6,
    jumps: 2,
  },
};

/** Stormcaller: lightning damage over time on a plus. */
export const stormCloud: Skill = {
  id: "storm-cloud",
  name: "Storm Cloud",
  category: "spell",
  description:
    "A storm cloud over an enemy and its four neighbours: lightning strikes each of them for a while.",
  mpCost: 8,
  target: "enemy",
  area: "plus",
  effect: {
    type: "status",
    status: {
      id: "storm-cloud",
      name: "Storm Cloud",
      effect: "damage",
      harmful: true,
      damageType: "lightning",
      stat: "magic",
      power: 0.2,
      interval: 50,
      ticks: 4,
    },
  },
};

/** Stormcaller: lightning on the enemy front row, which staggers it. */
export const thunderclap: Skill = {
  id: "thunderclap",
  name: "Thunderclap",
  category: "spell",
  description:
    "Thunder over the whole enemy front row: lightning x0.6, and each enemy hit loses a quarter of its turn gauge.",
  mpCost: 7,
  target: "enemy",
  area: "row",
  frontRow: true,
  effect: {
    type: "damage",
    kind: "magical",
    element: "lightning",
    power: 0.6,
    stagger: 0.25,
  },
};

/** The Stormcaller's skills. */
export const STORMCALLER_SKILLS = [chainLightning, stormCloud, thunderclap];

/** The Stormcaller: a back-row caster of lightning. */
export function stormcaller(): Archetype {
  return {
    id: "class-stormcaller",
    name: "Stormcaller",
    kind: "class",
    portrait: "stormcaller",
    baseStats: {
      maxHp: 80,
      maxMp: 40,
      attack: 6,
      magic: 19,
      defence: 7,
      spirit: 12,
      speed: 12,
    },
    weapon: {
      ...structuredClone(staff),
      id: "class-stormcaller-weapon",
      name: "Storm Staff",
      damageType: "lightning",
    },
    proficiencies: ["staff", "wand", "focus", "cloth"],
    skills: STORMCALLER_SKILLS.map((s) => s.id),
    traits: [],
    resistances: { lightning: 0.5 },
    preferredRow: 2,
    comesFrom: ["class-mage", "class-enchanter"],
  };
}
