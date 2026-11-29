import { type Creature, type Skill } from "@jforge/rules/core";
import { daggers } from "./weapons";

// The Rogue: its skills, then the class as a creature.

/**
 * Rogue: hides. Enemies can't single it out; its next damaging action is
 * an ambush for x2 and ends the stealth.
 */
export const vanish: Skill = {
  id: "vanish",
  name: "Vanish",
  category: "skill",
  description:
    "Hide for a while: enemies can't single you out, and your next attack ambushes for double damage.",
  mpCost: 6,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "stealth",
      name: "Stealth",
      effect: "stealth",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Rogue: coats its blade for a long while; every weapon hit (attacks and
 * strike skills) poisons, as the Viper's bite does.
 */
export const poisonBlade: Skill = {
  id: "poisonBlade",
  name: "Poison Blade",
  category: "skill",
  description:
    "Coat your blade for a long while: every weapon hit poisons its target.",
  mpCost: 5,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "poisonBlade",
      name: "Poison Blade",
      effect: "coat",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 450,
      ticks: 1,
    },
  },
};

/**
 * Rogue: hides another ally in smoke. Enemies can't single it out for a
 * while; unlike Stealth, acting doesn't end it and there's no ambush.
 */
export const smokeBomb: Skill = {
  id: "smokeBomb",
  name: "Smoke Bomb",
  category: "skill",
  description:
    "Hide another ally in smoke: enemies can't single it out for a while. Area attacks still hit it.",
  mpCost: 5,
  target: "ally",
  area: "single",
  notSelf: true,
  effect: {
    type: "status",
    status: {
      id: "smoke",
      name: "Smoke",
      effect: "smoke",
      harmful: false,
      stat: "magic",
      power: 0,
      interval: 100,
      ticks: 1,
    },
  },
};

/** Rogue: a dagger strike that hits a badly hurt enemy far harder. */
export const coupDeGrace: Skill = {
  id: "coupDeGrace",
  name: "Coup de Grâce",
  category: "skill",
  description: "A dagger strike; against an enemy below 30% HP it deals x2.5.",
  mpCost: 8,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, finisher: 2.5 },
};

/** Rogue: steps to any empty cell on its side, for half a turn. */
export const shadowstep: Skill = {
  id: "shadowstep",
  name: "Shadowstep",
  category: "skill",
  description:
    "Move to any empty cell on your side. Costs half a turn and keeps you hidden.",
  mpCost: 4,
  target: "any",
  area: "single",
  halfTurn: true,
  effect: { type: "teleport" },
};

/**
 * Fast and fragile: hides with Vanish, slips anywhere with Shadowstep, and
 * ambushes from stealth for double damage.
 */
export const rogue: Creature = {
  id: "rogue",
  name: "Rogue",
  stats: {
    maxHp: 80,
    maxMp: 20,
    attack: 19,
    magic: 4,
    defence: 9,
    spirit: 9,
    speed: 15,
  },
  weapon: daggers,
  skills: [vanish, shadowstep, poisonBlade, smokeBomb, coupDeGrace],
  preferredRow: 1,
};
