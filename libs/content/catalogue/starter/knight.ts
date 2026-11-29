import { type Creature, type Skill } from "@jforge/rules/core";
import { lance } from "./weapons";

// The Knight: its skills, then the class as a creature.

/**
 * Knight: for a while, the Knight and every ally in its row take less
 * physical damage (defence x1.5).
 */
export const shieldWall: Skill = {
  id: "shield-wall",
  name: "Shield Wall",
  category: "skill",
  description:
    "You and every ally in your row raise your guard: defence x1.5 for a while.",
  mpCost: 6,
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
 * Knight: stands guard over an ally next to it; for a while, enemies'
 * single-target hits on that ally land on the Knight instead.
 */
export const guard: Skill = {
  id: "guard",
  name: "Guard",
  category: "skill",
  description:
    "Stand guard over an ally next to you: for a while, single-target hits on it land on you instead.",
  mpCost: 5,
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
 * Knight: rams an enemy with its shield, knocking it a row back; if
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
 * Knight: runs to the front row of its column and strikes from there, so
 * a Knight pushed or placed back gets back into the line in one action.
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
 * Knight: pulls an adjacent ally out of the line. In the ally's column the
 * Knight takes the middle row and the ally the back row behind it; both
 * cells must be free. Being dragged back halves the ally's gauge; the
 * Knight braces (defence x1.3) until about its next turn.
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
 * Protector of the line: heavy and slow, with a lance. Where the Fighter
 * draws attacks, the Knight makes its row harder to break.
 */
export const knight: Creature = {
  id: "knight",
  name: "Knight",
  stats: {
    maxHp: 125,
    maxMp: 18,
    attack: 18,
    magic: 6,
    defence: 22,
    spirit: 12,
    speed: 8,
  },
  weapon: lance,
  skills: [shieldWall, guard, shieldBash, charge, rescue],
  preferredRow: 0,
};
