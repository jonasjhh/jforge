import type { Skill } from "@jforge/rules/core";
import { marker } from "./statuses";

// The Guard, a tier-1 class from the Fighter: the front line's
// wall. It holds the line (Provoke, Iron Stance: the Fighter's Brace made
// stronger, Second Wind) and hits back with its weight (Heavy Blow: the
// Fighter's Power Strike made stronger) and its shield (Shield Slam, which
// counts its defence and staggers more the sturdier it is).

/**
 * Guard: for a while, enemies that single out a target must pick the
 * Guard while they can reach it. Area attacks still go where they like.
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
    status: marker({
      id: "taunt",
      name: "Provoke",
      effect: "taunt",
      interval: 240,
    }),
  },
};

/** Guard: braces for a while; its own defence doubles. */
export const ironStance: Skill = {
  id: "iron-stance",
  name: "Iron Stance",
  category: "skill",
  description: "Brace yourself: your defence x2 for a long while.",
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
      duration: 300,
      harmful: false,
    },
  },
};

/** Guard: catches its breath and heals a quarter of its max HP. */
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

/** Guard: a heavier blow than the Fighter's Power Strike. */
export const heavyBlow: Skill = {
  id: "heavy-blow",
  name: "Heavy Blow",
  category: "skill",
  description: "Throw your whole weight into a blow (x1.5).",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.5 },
};

/**
 * Guard: hits with its shield, counting defence instead of attack, and
 * knocks 1% of the target's turn gauge away per point of defence, up to
 * half (see stagger.ts). Iron Stance makes it hit and stagger harder.
 */
export const shieldSlam: Skill = {
  id: "shield-slam",
  name: "Shield Slam",
  category: "skill",
  description:
    "Slam your shield into a foe: it hits by your defence instead of your attack, and knocks the foe's next turn back by 1% per point of defence (up to 50%).",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: {
    type: "strike",
    power: 1,
    byDefence: true,
    staggerPerDefence: 0.01,
  },
};

/** The Guard's skills. */
export const GUARD_SKILLS = [
  ironStance,
  provoke,
  secondWind,
  heavyBlow,
  shieldSlam,
];
