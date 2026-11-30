import { type Creature, type Skill } from "@jforge/rules/core";
import { holyStaff } from "./weapons";

// The Healer: its skills, then the class as a creature.

export const heal: Skill = {
  id: "heal",
  name: "Heal",
  category: "spell",
  description: "Restores HP to one ally.",
  mpCost: 8,
  target: "ally",
  area: "single",
  effect: { type: "heal", power: 1.6 },
};

export const revive: Skill = {
  id: "revive",
  name: "Revive",
  category: "spell",
  description: "Brings a knocked-out ally back with some HP.",
  mpCost: 20,
  target: "ally",
  area: "single",
  effect: { type: "revive", power: 1.5 },
};

/**
 * Heals a little at a time: more in total than Heal, but slow. Best cast on
 * the front line before the damage piles up.
 */
export const regen: Skill = {
  id: "regen",
  name: "Regen",
  category: "spell",
  description: "Heals one ally a little every few moments for a while.",
  mpCost: 10,
  target: "ally",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "regen",
      name: "Regen",
      effect: "heal",
      harmful: false,
      stat: "magic",
      power: 0.4,
      interval: 30,
      ticks: 5,
    },
  },
};

/** Healer: a holy bolt, so it has something to do when no one is hurt. */
export const smite: Skill = {
  id: "smite",
  name: "Smite",
  category: "spell",
  description: "A holy bolt (x1.2) at one enemy.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: { type: "damage", kind: "magical", element: "holy", power: 1.2 },
};

/** Removes poison and other harmful effects; leaves Regen alone. */
export const cure: Skill = {
  id: "cure",
  name: "Cure",
  category: "spell",
  description: "Removes harmful effects such as poison from one ally.",
  mpCost: 5,
  target: "ally",
  area: "single",
  effect: { type: "cleanse" },
};

export const healer: Creature = {
  id: "healer",
  name: "Healer",
  stats: {
    maxHp: 80,
    maxMp: 50,
    attack: 8,
    magic: 16,
    defence: 8,
    spirit: 20,
    speed: 11,
  },
  weapon: holyStaff,
  skills: [heal, regen, cure, revive, smite],
  preferredRow: 2,
};
