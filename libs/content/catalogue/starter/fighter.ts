import { type Creature, type Skill } from "@jforge/rules/core";
import { sword } from "./weapons";

// The Fighter: its skills, then the class as a creature.

/** Fighter: one wide swing through every enemy the sword can reach. */
export const cleave: Skill = {
  id: "cleave",
  name: "Cleave",
  category: "skill",
  description: "A wide swing that strikes every enemy within reach.",
  mpCost: 5,
  target: "enemy",
  area: "reach",
  effect: { type: "strike", power: 0.7 },
};

/** Fighter: a tearing cut that leaves its target bleeding. */
export const rend: Skill = {
  id: "rend",
  name: "Rend",
  category: "skill",
  description:
    "A tearing cut (x0.8) that leaves its target bleeding if it survives: slash damage over time that worsens each time it attacks, uses a skill or moves.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, leaves: "bleed" },
};

/**
 * Fighter: for a while, enemies that single out a target must pick the
 * Fighter while they can reach it. Area attacks still go where they like.
 */
export const provoke: Skill = {
  id: "provoke",
  name: "Provoke",
  category: "skill",
  description:
    "Dares the enemies: for a while, any enemy that can single you out must target you.",
  mpCost: 5,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "taunt",
      name: "Provoke",
      effect: "taunt",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/** Fighter: braces for a while; its own defence doubles. */
export const ironStance: Skill = {
  id: "iron-stance",
  name: "Iron Stance",
  category: "skill",
  description: "Brace yourself: your defence x2 for a while.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Iron Stance",
      stat: "defence",
      op: "mul",
      value: 2,
      duration: 150,
      harmful: false,
    },
  },
};

/** Fighter: catches its breath and heals a quarter of its max HP. */
export const secondWind: Skill = {
  id: "second-wind",
  name: "Second Wind",
  category: "skill",
  description: "Catch your breath: heal a quarter of your max HP.",
  mpCost: 6,
  target: "self",
  area: "single",
  effect: { type: "heal", power: 0.25, of: "maxHp" },
};

/** Fighter: rallies its row; it and every ally in it hit harder. */
export const warCry: Skill = {
  id: "war-cry",
  name: "War Cry",
  category: "spell",
  description:
    "Rally your row: you and every ally in it get attack x1.3 for a while.",
  mpCost: 5,
  target: "self",
  area: "row",
  effect: {
    type: "modify",
    modifier: {
      name: "War Cry",
      stat: "attack",
      op: "mul",
      value: 1.3,
      duration: 150,
      harmful: false,
    },
  },
};

export const fighter: Creature = {
  id: "fighter",
  name: "Fighter",
  stats: {
    maxHp: 120,
    maxMp: 10,
    attack: 22,
    magic: 4,
    defence: 18,
    spirit: 8,
    speed: 10,
  },
  weapon: sword,
  skills: [cleave, provoke, ironStance, secondWind, warCry, rend],
  preferredRow: 0,
};
