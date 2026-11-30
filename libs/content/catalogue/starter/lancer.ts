import { type Creature, type Skill } from "@jforge/rules/core";
import { spear } from "./weapons";

// The Lancer: its skills, then the class as a creature.

/** Lancer: a thrust between the plates: half the target's defence counts. */
export const armourPierce: Skill = {
  id: "armour-pierce",
  name: "Armour Pierce",
  category: "skill",
  description:
    "A thrust (x1.0) between the plates: only half the target's defence counts.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, armourPierce: 0.5 },
};

/** Lancer: a jarring thrust that knocks the target's next turn back. */
export const staggeringThrust: Skill = {
  id: "staggering-thrust",
  name: "Staggering Thrust",
  category: "skill",
  description:
    "A jarring thrust (x0.8) that knocks a quarter off the target's turn gauge, unless it is casting.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, stagger: 0.25 },
};

/** Lancer: a strike that leaves its target weakened: it deals less. */
export const weakeningStrike: Skill = {
  id: "weakening-strike",
  name: "Weakening Strike",
  category: "skill",
  description:
    "A strike (x0.8) that weakens its target: it deals x0.75 damage for a while.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, weaken: 0.75 },
};

/** Lancer: thrusts through the target into the unit right behind it. */
export const skewer: Skill = {
  id: "skewer",
  name: "Skewer",
  category: "skill",
  description: "Spear thrust through the target and the unit behind it.",
  mpCost: 4,
  target: "enemy",
  area: "line",
  effect: { type: "strike", power: 0.9 },
};

/** Lancer: drags an enemy one row forward, out of cover. */
export const hook: Skill = {
  id: "hook",
  name: "Hook",
  category: "skill",
  description:
    "Pulls an enemy one row forward. If something is in the way, it crashes into it.",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.6, push: -1 },
};

/**
 * Lancer: runs to the front row of its column and strikes from there, so
 * a Lancer pushed or placed back gets back into the line in one action.
 */
export const charge: Skill = {
  id: "charge",
  name: "Charge",
  category: "skill",
  description:
    "Run to the front of your column and strike an enemy within reach from there. The way must be clear.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, advance: true },
};

/**
 * Spear fighter: reaches the front-most unit and the one behind it. Pulls
 * enemies out of cover and punishes stacked columns.
 */
export const lancer: Creature = {
  id: "lancer",
  name: "Lancer",
  stats: {
    maxHp: 105,
    maxMp: 16,
    attack: 20,
    magic: 4,
    defence: 14,
    spirit: 8,
    speed: 11,
  },
  weapon: spear,
  skills: [
    skewer,
    hook,
    armourPierce,
    staggeringThrust,
    weakeningStrike,
    charge,
  ],
  preferredRow: 0,
};
