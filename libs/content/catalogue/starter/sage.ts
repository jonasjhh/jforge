import { type Creature, type Skill } from "@jforge/rules/core";
import { tome } from "./weapons";

// The Sage: its skills, then the class as a creature.

/**
 * Sage: lays bare one enemy's weak points; for a while it takes x1.3 from
 * every damage type (its `taken` strength). Immune stays immune.
 */
export const expose: Skill = {
  id: "expose",
  name: "Expose",
  category: "spell",
  description:
    "Lays bare one enemy's weak points: it takes x1.3 damage of every type for a while.",
  mpCost: 8,
  target: "enemy",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "exposed",
      name: "Exposed",
      effect: "expose",
      harmful: true,
      stat: "magic",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Sage: words that bind an enemy's tongue. For a while (150 game time) it
 * can't use skills, only attack, move, defend or wait; a cast it is in the
 * middle of fizzles. Harmful, so Cure removes it.
 */
export const silence: Skill = {
  id: "silence",
  name: "Silence",
  category: "spell",
  description:
    "Binds one enemy's tongue: for a while it can't cast spells, and a spell it is casting fizzles.",
  mpCost: 9,
  target: "enemy",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "silenced",
      name: "Silenced",
      effect: "silence",
      harmful: true,
      stat: "magic",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/**
 * Sage: an arcane bolt (x0.8) that also burns 10 MP off its target, so a
 * caster has fewer skills left. Little use on foes without MP.
 */
export const manaBurn: Skill = {
  id: "mana-burn",
  name: "Mana Burn",
  category: "spell",
  description: "An arcane bolt (x0.8) that burns away 10 of the target's MP.",
  mpCost: 7,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "arcane",
    power: 0.8,
    burnMp: 10,
  },
};

/**
 * Sage: an arcane bolt (x1.0) that hits x1.6 an empowered target: one
 * casting, or with a helpful status or modifier (isEmpowered).
 */
export const rebuke: Skill = {
  id: "rebuke",
  name: "Rebuke",
  category: "spell",
  description:
    "An arcane bolt (x1.0) that strikes x1.6 at an enemy casting a spell or strengthened by a helpful effect.",
  mpCost: 6,
  target: "enemy",
  area: "single",
  effect: {
    type: "damage",
    kind: "magical",
    element: "arcane",
    power: 1,
    vsEmpowered: 1.6,
  },
};

/**
 * Sage: an arcane wave down one enemy row. Its power is shared by everyone
 * it hits: a lone enemy takes the most, a crowded row a little each.
 */
export const arcaneWave: Skill = {
  id: "arcane-wave",
  name: "Arcane Wave",
  category: "spell",
  description:
    "An arcane wave through one enemy row: x2 power shared by everyone hit, at most x1.5 each.",
  mpCost: 10,
  target: "enemy",
  area: "row",
  effect: {
    type: "damage",
    kind: "magical",
    element: "arcane",
    power: 1.5,
    split: 2,
  },
};

/**
 * Knowledge and counter-magic: where the Mage destroys and the Healer
 * restores, the Sage weakens enemies and undoes what they do.
 */
export const sage: Creature = {
  id: "sage",
  name: "Sage",
  stats: {
    maxHp: 75,
    maxMp: 45,
    attack: 6,
    magic: 18,
    defence: 7,
    spirit: 20,
    speed: 11,
  },
  weapon: tome,
  skills: [expose, silence, manaBurn, rebuke, arcaneWave],
  preferredRow: 2,
};
