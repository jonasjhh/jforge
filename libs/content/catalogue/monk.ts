import type { Archetype, Skill } from "@jforge/rules/core";
import { fists } from "./starter";

// The Monk, a third-level class from the Warrior and the Duelist: an
// unarmed fighter of punches and kicks, all skills, so silence never stops
// it. Hundred Fists rains blows on one foe, Koppo Strike breaks through
// defence, Flying Kick leaps to another column and kicks its target back,
// Meditate gathers its strength and Golden Bell hardens its body
// against blows.

/** Monk: a whirlwind of punches on one foe. */
export const hundredFists: Skill = {
  id: "hundred-fists",
  name: "Hundred Fists",
  category: "skill",
  description: "A whirlwind of punches on one foe: four blows (x0.35 each).",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.35, hits: 4 },
};

/** Monk: a bone-breaking knuckle strike that ignores half of defence. */
export const koppoStrike: Skill = {
  id: "koppo-strike",
  name: "Koppo Strike",
  category: "skill",
  description:
    "A bone-breaking knuckle strike (x1.1) that ignores half its target's defence.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.1, armourPierce: 0.5 },
};

/** Monk: leaps to the target's column and kicks it back. */
export const flyingKick: Skill = {
  id: "flying-kick",
  name: "Flying Kick",
  category: "skill",
  description:
    "Leap to the front of your target's column and kick it past cover (x1.0), pushing it back a row.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, blink: true, push: 1 },
};

/** Monk: gathers its strength, dealing more for a while. */
export const meditate: Skill = {
  id: "meditate",
  name: "Meditate",
  category: "skill",
  description: "Gather your strength for a while: deal x1.3 damage.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "meditation",
      name: "Meditation",
      effect: "bless",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 300,
      ticks: 1,
      dealt: 1.3,
      taken: 1,
    },
  },
};

/** Monk: a hardened body that takes less damage but moves slower. */
export const goldenBell: Skill = {
  id: "golden-bell",
  name: "Golden Bell",
  category: "skill",
  description:
    "Harden your body like a bronze bell for a while: take x0.7 damage, but move at x0.8 speed.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "goldenBell",
      name: "Golden Bell",
      effect: "bless",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 300,
      ticks: 1,
      dealt: 1,
      taken: 0.7,
      speed: 0.8,
    },
  },
};

/** The Monk's skills. */
export const MONK_SKILLS = [
  hundredFists,
  koppoStrike,
  flyingKick,
  meditate,
  goldenBell,
];

/** The Monk: a quick, unarmoured front-liner who fights with fists and feet. */
export function monk(): Archetype {
  return {
    id: "class-monk",
    name: "Monk",
    kind: "class",
    portrait: "monk",
    baseStats: {
      maxHp: 105,
      maxMp: 20,
      // Its fists add half its speed (15) to this.
      attack: 13,
      magic: 6,
      defence: 13,
      spirit: 13,
      speed: 15,
    },
    weapon: { ...structuredClone(fists), id: "class-monk-weapon" },
    // Its other fist: with no weapon held, both hit, one after the other.
    offHand: { ...structuredClone(fists), id: "class-monk-off-hand" },
    proficiencies: ["leather"],
    passives: ["dualWield"],
    skills: MONK_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 0,
    comesFrom: ["class-warrior", "class-duelist"],
  };
}
