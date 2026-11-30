import type { Archetype, Skill } from "@jforge/rules/core";
import { staff } from "./starter";

// The Cleric, a third-level class from the Healer and the Enchanter: a
// middle-row priest of light and shadow. Ward and Grace keep one ally up,
// Prayer heals a crowd, Rebirth brings the fallen back, and Atonement and
// Torment hurt foes, the first healing the Cleric as it does.

/** Cleric: an ally takes far less damage of every type for a while. */
export const ward: Skill = {
  id: "ward",
  name: "Ward",
  category: "spell",
  description:
    "Wards one ally: it takes x0.4 damage of every type for a while.",
  mpCost: 7,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "warded",
      name: "Ward",
      effect: "bless",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 150,
      ticks: 1,
      dealt: 1,
      taken: 0.4,
    },
  },
};

/** Cleric: a holy bolt that heals the Cleric by all the damage it deals. */
export const atonement: Skill = {
  id: "atonement",
  name: "Atonement",
  category: "spell",
  description:
    "A holy bolt (x1.0) at one enemy; heals you by all the damage it deals.",
  mpCost: 7,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "holy",
    power: 1,
    drain: 1,
  },
};

/** Cleric: heals an ally and everyone in the eight cells around it. */
export const prayer: Skill = {
  id: "prayer",
  name: "Prayer",
  category: "spell",
  description:
    "Heals an ally and everyone in the eight cells around it (x1.0). Anyone in the area is healed, foes too.",
  mpCost: 10,
  target: "ally",
  area: "square",
  effect: { type: "heal", power: 1 },
};

/** Cleric: a quick, cheap heal on one ally. */
export const grace: Skill = {
  id: "grace",
  name: "Grace",
  category: "spell",
  description: "A simple heal on one ally (x1.2).",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: { type: "heal", power: 1.2 },
};

/** Cleric: brings a fallen ally back, stronger than the Healer's Revive. */
export const rebirth: Skill = {
  id: "rebirth",
  name: "Rebirth",
  category: "spell",
  description: "Brings a fallen ally back to its feet with 2 x your magic HP.",
  mpCost: 16,
  target: "ally",
  area: "single",
  effect: { type: "revive", power: 2 },
};

/** Cleric: shadow damage over time on one foe, past cover. */
export const torment: Skill = {
  id: "torment",
  name: "Torment",
  category: "spell",
  description:
    "Torments one enemy you can see, even behind cover: shadow damage over time.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  ignoreCover: true,
  effect: {
    type: "status",
    status: {
      id: "tormented",
      name: "Tormented",
      effect: "damage",
      harmful: true,
      damageType: "shadow",
      stat: "magic",
      power: 0.35,
      interval: 50,
      ticks: 6,
    },
  },
};

/** The Cleric's skills. */
export const CLERIC_SKILLS = [ward, atonement, prayer, grace, rebirth, torment];

/** The Cleric: a back-row priest that heals, shields and punishes. */
export function cleric(): Archetype {
  return {
    id: "class-cleric",
    name: "Cleric",
    kind: "class",
    portrait: "cleric",
    baseStats: {
      maxHp: 88,
      maxMp: 48,
      attack: 8,
      magic: 17,
      defence: 9,
      spirit: 19,
      speed: 10,
    },
    weapon: {
      ...structuredClone(staff),
      id: "class-cleric-weapon",
      name: "Prayer Staff",
      damageType: "holy",
    },
    proficiencies: ["staff", "cloth"],
    skills: CLERIC_SKILLS.map((s) => s.id),
    traits: [],
    resistances: { holy: 0.5 },
    preferredRow: 1,
    comesFrom: ["class-healer", "class-enchanter"],
  };
}
