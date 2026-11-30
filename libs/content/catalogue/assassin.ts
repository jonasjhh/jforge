import type { Archetype, Skill } from "@jforge/rules/core";
import { daggers } from "./starter";

// The Assassin, a third-level class from the Thief and the Duelist: a
// dagger fighter who finishes the weak and wears down the strong. Garrote
// leaves a long bleed that grows with its target's max HP and silences
// it, Bleed Out cashes that bleed in at once, Assassinate blinks past
// cover to finish a wounded target, and Dual Strike is a plain blow with
// each hand.

/** Assassin: a light strike that leaves a long bleed by the target's max HP. */
export const garrote: Skill = {
  id: "garrote",
  name: "Garrote",
  category: "skill",
  description:
    "A choking wire (x0.3) that leaves its target bleeding slowly for a long while, more the more max HP it has, and silences it for a moment.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.3, leaves: "garrote" },
};

/** Assassin: a strike that deals a target's Garrote all at once. */
export const bleedOut: Skill = {
  id: "bleed-out",
  name: "Bleed Out",
  category: "skill",
  description:
    "A cut (x0.8) that ends its target's Garrote and deals all of it at once, at x1.5.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, bleedOut: 1.5 },
};

/** Assassin: blinks past cover to finish a wounded target. */
export const assassinate: Skill = {
  id: "assassinate",
  name: "Assassinate",
  category: "skill",
  description:
    "Blink to the front of your target's column and strike past cover (x1.0, x3 below 30% HP).",
  mpCost: 8,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, blink: true, finisher: 3 },
};

/** Assassin: a strike with each hand. */
export const dualStrike: Skill = {
  id: "dual-strike",
  name: "Dual Strike",
  category: "skill",
  description: "Strike once with each hand: two dagger strikes (x0.6 each).",
  mpCost: 3,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.6, hits: 2 },
};

/** The Assassin's skills. */
export const ASSASSIN_SKILLS = [garrote, bleedOut, assassinate, dualStrike];

/** The Assassin: fast and frail, a finisher with daggers. */
export function assassin(): Archetype {
  return {
    id: "class-assassin",
    name: "Assassin",
    kind: "class",
    portrait: "assassin",
    baseStats: {
      maxHp: 80,
      maxMp: 30,
      attack: 22,
      magic: 4,
      defence: 8,
      spirit: 8,
      speed: 18,
    },
    weapon: {
      ...structuredClone(daggers),
      id: "class-assassin-weapon",
    },
    proficiencies: ["dagger", "sword", "leather"],
    passives: ["dualWield"],
    skills: ASSASSIN_SKILLS.map((s) => s.id),
    traits: [],
    preferredRow: 1,
    comesFrom: ["class-thief", "class-duelist"],
  };
}
