import { type Creature, type Skill } from "@jforge/rules/core";
import { pike } from "./weapons";

// The Phalanx, from the Spearman: the line of spears and shields. Its
// skills, then the class as a creature.

/**
 * Phalanx: for a while, the Phalanx and every ally in its row take less
 * physical damage (defence x1.5).
 */
export const shieldWall: Skill = {
  id: "shield-wall",
  name: "Shield Wall",
  category: "skill",
  description:
    "You and every ally in your row raise your guard: defence x1.5 for a while.",
  mpCost: 4,
  target: "self",
  area: "row",
  effect: {
    type: "modify",
    modifier: {
      name: "Shield Wall",
      stat: "defence",
      op: "mul",
      value: 1.5,
      duration: 150,
      harmful: false,
    },
  },
};

/**
 * Phalanx: stands guard over an ally next to it; for a while, enemies'
 * single-target hits on that ally land on the Phalanx instead.
 */
export const guard: Skill = {
  id: "guard",
  name: "Guard",
  category: "skill",
  description:
    "Stand guard over an ally next to you: for a while, single-target hits on it land on you instead.",
  mpCost: 4,
  target: "ally",
  area: "single",
  notSelf: true,
  adjacent: true,
  effect: {
    type: "status",
    status: {
      id: "guarded",
      name: "Guarded",
      effect: "guard",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Phalanx: rams an enemy with its shield, knocking it a row back; if
 * something is in the way, it crashes into it for x1.5 impact.
 */
export const shieldBash: Skill = {
  id: "shield-bash",
  name: "Shield Bash",
  category: "skill",
  description:
    "Ram an enemy within reach: x0.8 damage and it is knocked a row back. Blocked, it crashes for x1.5 impact instead.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, push: 1 },
};

/**
 * Phalanx: sets its spears; for a while, any enemy that hits a unit in its
 * row in melee, facing it, takes a thrust back (see setSpears.ts in
 * @jforge/battle).
 */
export const setSpears: Skill = {
  id: "set-spears",
  name: "Set Spears",
  category: "skill",
  description:
    "Set your spears: for a while, any enemy that hits you or your row in melee from the columns you face takes a thrust back (x0.5).",
  mpCost: 5,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "set-spears",
      name: "Set Spears",
      effect: "setSpears",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Phalanx: the line advances behind its pikes, driving the whole enemy
 * front row a row back; one with no room crashes for impact instead.
 */
export const pushOfPike: Skill = {
  id: "push-of-pike",
  name: "Push of Pike",
  category: "skill",
  description:
    "Drive into the enemy front row: x0.6 damage to each and they are pushed a row back. One with no room crashes for x1.5 impact instead.",
  mpCost: 7,
  target: "enemy",
  area: "row",
  frontRow: true,
  effect: { type: "strike", power: 0.6, push: 1 },
};

/**
 * Not taken by any class for now (the Phalanx holds the line instead).
 * Pulls an adjacent ally out of the line. In the ally's column the
 * Phalanx takes the middle row and the ally the back row behind it; both
 * cells must be free. Being dragged back halves the ally's gauge; the
 * Phalanx braces (defence x1.3) until about its next turn.
 */
export const rescue: Skill = {
  id: "rescue",
  name: "Rescue",
  category: "skill",
  description:
    "Pull an ally next to you back out of the line: in its column you take the middle row and it the back row behind you. It loses half its turn gauge; you brace (defence x1.3) until about your next turn.",
  mpCost: 7,
  target: "ally",
  area: "single",
  notSelf: true,
  adjacent: true,
  effect: { type: "rescue" },
};

/**
 * Protector of the line: heavy and slow, with a pike over its shield
 * (Strong). Where the Fighter draws attacks, the Phalanx makes its row
 * harder to break and costly to strike.
 */
export const phalanx: Creature = {
  id: "phalanx",
  name: "Phalanx",
  stats: {
    maxHp: 125,
    maxMp: 18,
    attack: 18,
    magic: 6,
    defence: 22,
    spirit: 12,
    speed: 8,
  },
  weapon: pike,
  skills: [shieldWall, setSpears, pushOfPike, shieldBash, guard],
  preferredRow: 0,
};
