import { type Creature, type Skill } from "@jforge/rules/core";
import { hourglass } from "./weapons";

// The Chronomancer: its skills, then the class as a creature.

/** Chronomancer: an ally's gauge fills 50% faster for a while. */
export const haste: Skill = {
  id: "haste",
  name: "Haste",
  category: "spell",
  description: "One ally acts more often for a while (speed x1.5).",
  mpCost: 8,
  target: "ally",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Haste",
      stat: "speed",
      op: "mul",
      value: 1.5,
      duration: 150,
      harmful: false,
    },
  },
};

/** Chronomancer: an enemy's gauge fills at half speed for a while. */
export const slow: Skill = {
  id: "slow",
  name: "Slow",
  category: "spell",
  description: "One enemy acts less often for a while (speed x0.5).",
  mpCost: 8,
  target: "enemy",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Slow",
      stat: "speed",
      op: "mul",
      value: 0.5,
      duration: 150,
      harmful: true,
    },
  },
};

/** Chronomancer: fills another ally's gauge, so it acts right away. */
export const quicken: Skill = {
  id: "quicken",
  name: "Quicken",
  category: "spell",
  description: "Another ally acts right away.",
  mpCost: 12,
  target: "ally",
  area: "single",
  notSelf: true,
  effect: { type: "gauge", to: 1 },
};

/**
 * Chronomancer: a bomb on one enemy that goes off when its time runs out,
 * or as soon as the enemy falls, hitting it and its neighbours.
 */
export const timeBomb: Skill = {
  id: "timeBomb",
  name: "Time Bomb",
  category: "spell",
  description:
    "Plants a bomb on one enemy. It explodes when time runs out or the enemy falls, hitting it and its neighbours.",
  mpCost: 10,
  target: "enemy",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "timeBomb",
      name: "Time Bomb",
      effect: "bomb",
      harmful: true,
      damageType: "arcane",
      stat: "magic",
      power: 1,
      interval: 90,
      ticks: 1,
    },
  },
};

/**
 * Chronomancer: one ally gets back the HP it lost since its last turn
 * ended, however much that was.
 */
export const rewind: Skill = {
  id: "rewind",
  name: "Rewind",
  category: "spell",
  description: "One ally gets back all the HP it lost since its last turn.",
  mpCost: 10,
  target: "ally",
  area: "single",
  effect: { type: "rewind" },
};

/**
 * Controls time instead of dealing damage: speeds allies up, slows enemies
 * down, and can give an ally its turn right now.
 */
export const chronomancer: Creature = {
  id: "chronomancer",
  name: "Chronomancer",
  stats: {
    maxHp: 75,
    maxMp: 50,
    attack: 8,
    magic: 18,
    defence: 8,
    spirit: 18,
    speed: 12,
  },
  weapon: hourglass,
  skills: [haste, slow, quicken, timeBomb, rewind],
  preferredRow: 2,
};
