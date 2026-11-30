import { MELEE_WEAPONS, type Archetype, type Skill } from "@jforge/rules/core";
import { sword } from "./starter";

// The Berserker, a third-level class from the Warrior and the Fighter: a
// front-line axeman in leather who trades safety for damage. Whirlwind sweeps the
// enemy front row, Sunder splits armour, Bloodletting Strike feeds on the
// wounds it opens, and Frenzy makes it faster and deadlier but easier to
// hurt.

/** Berserker: a spinning swing at the whole enemy front row. */
export const whirlwind: Skill = {
  id: "whirlwind",
  name: "Whirlwind",
  category: "skill",
  description: "A spinning swing (x0.7) at every enemy in their front row.",
  mpCost: 6,
  target: "enemy",
  area: "row",
  frontRow: true,
  effect: { type: "strike", power: 0.7 },
};

/** Berserker: a blow that splits armour, lowering defence for a while. */
export const sunder: Skill = {
  id: "sunder",
  name: "Sunder",
  category: "skill",
  description:
    "A splitting blow (x1.0) that leaves its target's defence at x0.7 for a while if it survives.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, leaves: "sunder" },
};

/** Berserker: a deep cut that bleeds the target and heals the Berserker. */
export const bloodlettingStrike: Skill = {
  id: "bloodletting-strike",
  name: "Bloodletting Strike",
  category: "skill",
  description:
    "A deep cut (x1.2) that heals you by 30% of the damage and leaves its target bleeding if it survives.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.2, leaves: "bleed", drain: 0.3 },
};

/** Berserker: faster and deadlier for a while, but easier to hurt. */
export const frenzy: Skill = {
  id: "frenzy",
  name: "Frenzy",
  category: "skill",
  description:
    "Fly into a frenzy for a while: deal x1.4 damage, take x1.25 and move at x1.5 speed.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "frenzy",
      name: "Frenzy",
      effect: "bless",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 300,
      ticks: 1,
      dealt: 1.4,
      taken: 1.25,
      speed: 1.5,
    },
  },
};

/** The Berserker's skills. */
export const BERSERKER_SKILLS = [whirlwind, sunder, bloodlettingStrike, frenzy];

/** The Berserker: a front-line axeman in leather, all attack and little defence. */
export function berserker(): Archetype {
  return {
    id: "class-berserker",
    name: "Berserker",
    kind: "class",
    portrait: "berserker",
    baseStats: {
      maxHp: 125,
      maxMp: 30,
      attack: 24,
      magic: 4,
      defence: 12,
      spirit: 8,
      speed: 11,
    },
    weapon: {
      ...structuredClone(sword),
      id: "class-berserker-weapon",
      name: "Greataxe",
      damageType: "chop",
    },
    proficiencies: [...MELEE_WEAPONS, "leather"],
    skills: BERSERKER_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 0,
    comesFrom: ["class-warrior", "class-fighter"],
  };
}
