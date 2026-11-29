import { type Creature, type Skill } from "@jforge/rules/core";
import { bow } from "./weapons";

// The Archer: its skills, then the class as a creature.

/**
 * Archer: arrows rain down on a 3x3 area. Aimed past the enemy front row
 * it spares your own; aimed at it, it spills onto your front line.
 */
export const volley: Skill = {
  id: "volley",
  name: "Volley",
  category: "skill",
  description:
    "Arrows rain on a 3x3 area (x0.5 each), over cover. Aimed at the enemy front row, it hits your own front row too.",
  mpCost: 8,
  target: "enemy",
  area: "square",
  notFromFront: true,
  ignoreCover: true,
  effect: { type: "strike", power: 0.5 },
};

/** Archer: a shot that pins its target, which acts less often for a while. */
export const pinningShot: Skill = {
  id: "pinning-shot",
  name: "Pinning Shot",
  category: "skill",
  description:
    "A shot (x0.7) that pins its target: speed x0.7 for a while if it survives.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.7, leaves: "pin" },
};

/** Archer: a light shot for half a turn, so the Archer acts again soon. */
export const quickShot: Skill = {
  id: "quick-shot",
  name: "Quick Shot",
  category: "skill",
  description: "A quick shot (x0.6) that costs only half a turn.",
  mpCost: 3,
  target: "enemy",
  area: "single",
  halfTurn: true,
  effect: { type: "strike", power: 0.6 },
};

/** Archer: a burning arrow: pierce on the hit, then fire over time. */
export const fireArrow: Skill = {
  id: "fire-arrow",
  name: "Fire Arrow",
  category: "skill",
  description:
    "A burning arrow (x0.8) that sets its target alight: fire damage over time if it survives.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, leaves: "ignite" },
};

/**
 * Archer: a careful shot over the front line at a covered enemy. It takes
 * aim first (castTime) and lands on the aimed cell, so the target can step
 * out of it; x1.5 makes up for the wait. Not from the front row.
 */
export const aimedShot: Skill = {
  id: "aimed-shot",
  name: "Aimed Shot",
  category: "skill",
  description:
    "Take aim, then a careful shot (x1.5) that finds any visible enemy, even in cover. It lands where the target stood. Not while locked in melee in the front row.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  castTime: 40,
  notFromFront: true,
  ignoreCover: true,
  effect: { type: "strike", power: 1.5 },
};

export const archer: Creature = {
  id: "archer",
  name: "Archer",
  stats: {
    maxHp: 90,
    maxMp: 20,
    attack: 18,
    magic: 6,
    defence: 10,
    spirit: 10,
    speed: 12,
  },
  weapon: bow,
  skills: [aimedShot, volley, pinningShot, quickShot, fireArrow],
  preferredRow: 1,
};
