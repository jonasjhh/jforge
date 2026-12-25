import { type Creature, type Skill } from "@jforge/rules/core";
import { sword } from "./weapons";

// The Warrior: its skills, then the class as a creature. The Warrior is
// the attacker of the front line: wide swings, bleeding cuts, a rally, a
// slow crushing blow and an execution. Holding the line (Provoke, Iron
// Stance, Second Wind) is the Guard's (../guard.ts).

/** Warrior: one wide swing through every enemy the sword can reach. */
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

/** Warrior: a tearing cut that leaves its target bleeding. */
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

/** Warrior: rallies its row; it and every ally in it hit harder. */
export const warCry: Skill = {
  id: "war-cry",
  name: "War Cry",
  category: "spell",
  description:
    "Rally your row: you and every ally in it get attack x1.3 for a long while.",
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
      duration: 300,
      harmful: false,
    },
  },
};

/**
 * Warrior: winds up (castTime 40), then lands a crushing blow (x2.2): the
 * Fighter's Power Strike grown slow and huge.
 */
export const mightySwing: Skill = {
  id: "mighty-swing",
  name: "Mighty Swing",
  category: "skill",
  description:
    "Wind up, then bring your weapon down with everything you have (x2.2). Takes a moment to swing.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  castTime: 40,
  effect: { type: "strike", power: 2.2 },
};

/**
 * Warrior: finishes a foe below a fifth of its max HP, whatever its shield
 * (see execute.ts). Never a boss; a lifeline still holds.
 */
export const execute: Skill = {
  id: "execute",
  name: "Execute",
  category: "skill",
  description:
    "Finish a foe below 20% of its max HP: it falls, shield or not. Bosses are too mighty, and a lifeline still holds.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1, execute: 0.2 },
};

export const warrior: Creature = {
  id: "warrior",
  name: "Warrior",
  stats: {
    maxHp: 120,
    maxMp: 14,
    attack: 25,
    magic: 4,
    defence: 15,
    spirit: 8,
    speed: 10,
  },
  weapon: sword,
  skills: [cleave, rend, warCry, mightySwing, execute],
  preferredRow: 0,
};
