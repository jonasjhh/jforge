import type { Skill } from "@jforge/rules/core";

// The Spearman, a second-level class from the Squire: a foot soldier with
// a spear and the company's banner. Its skills are stronger than the
// Squire's and lesser than those of the classes that come from it (the
// Phalanx, the Lancer, the Huntsman): it strikes from the second row
// (Thrust) and through armour (Piercing Thrust), keeps the enemy's front
// at spear's length (Spear Wall), shares its allies' blows (Close Ranks)
// and rallies those around it (Rally).

/** Spearman: a spear thrust that loses nothing from the middle row. */
export const thrust: Skill = {
  id: "thrust",
  name: "Thrust",
  category: "skill",
  description:
    "Thrust with your spear (x1.4), at full strength even from the middle row.",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.4, fullFromMiddle: true },
};

/**
 * Spearman: for a while, enemies in the front row of its column and both
 * neighbours deal its row less melee damage, and an enemy that steps or
 * charges into the front or middle row there takes a free spear hit (see
 * spearWall.ts and spearHit.ts in @jforge/battle).
 */
export const spearWall: Skill = {
  id: "spear-wall",
  name: "Spear Wall",
  category: "skill",
  description:
    "Level your spear at the enemy: for a while, enemies in the front row facing you deal your row x0.75 melee damage, and any enemy that steps or charges into reach takes a free hit (x0.8).",
  mpCost: 6,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "spear-wall",
      name: "Spear Wall",
      effect: "spearWall",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Spearman: the banner raised. It and the allies next to it receive more
 * healing for a while, and the allies' next turns come sooner.
 */
export const rally: Skill = {
  id: "rally",
  name: "Rally",
  category: "skill",
  description:
    "Raise the banner: allies next to you get 20% of a turn at once, and you and they receive x1.25 healing for a while.",
  mpCost: 5,
  target: "self",
  area: "near",
  effect: {
    type: "status",
    hasten: 0.2,
    status: {
      id: "rally",
      name: "Rally",
      effect: "rally",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Spearman: for a while, half of each melee hit on an ally next to it, as
 * the ally's defence leaves it, comes off the Spearman instead.
 */
export const closeRanks: Skill = {
  id: "close-ranks",
  name: "Close Ranks",
  category: "skill",
  description:
    "Stand shoulder to shoulder: for a while, you take half of each melee hit on an ally next to you.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "close-ranks",
      name: "Close Ranks",
      effect: "closeRanks",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/** Spearman: a thrust through the joints of armour. */
export const piercingThrust: Skill = {
  id: "piercing-thrust",
  name: "Piercing Thrust",
  category: "skill",
  description:
    "Drive the spear through a gap in the armour (x0.8): only half the target's defence counts.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, armourPierce: 0.5 },
};

/** The Spearman's skills. */
export const SPEARMAN_SKILLS = [
  thrust,
  spearWall,
  rally,
  closeRanks,
  piercingThrust,
];
