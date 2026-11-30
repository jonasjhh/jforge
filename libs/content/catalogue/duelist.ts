import type { Skill } from "@jforge/rules/core";

// The Duelist, a tier-1 class from the Scout: a fencer with a
// one-handed sword who fights in the front row. Its skills are stronger
// than the Scout's and lesser than those of the classes that come from
// it: it closes in (Lunge), turns a blow aside and answers it (Parry),
// quickens its feet (Footwork), finds the gaps in armour (Puncture) and
// knocks an enemy's weapon away (Disarm).

/** Duelist: steps up to the front of a column and strikes. */
export const lunge: Skill = {
  id: "lunge",
  name: "Lunge",
  category: "skill",
  description:
    "Lunge to your front-row cell in an enemy's column (it must be empty) and strike that enemy (x0.9), wherever it stands in the column.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.9, blink: true },
};

/**
 * Duelist: for a while, the first melee blow on it (a plain attack or a
 * single-target strike that isn't thrown) is parried and answered (see
 * parry.ts in @jforge/battle).
 */
export const parry: Skill = {
  id: "parry",
  name: "Parry",
  category: "skill",
  description:
    "Stand ready: for a while, the next melee blow on you (an attack or a single-target strike) deals nothing, and you riposte (x1). Ranged hits, spells and areas get through.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "status",
    status: {
      id: "parry",
      name: "Parry",
      effect: "parry",
      harmful: false,
      stat: "attack",
      power: 0,
      interval: 150,
      ticks: 1,
    },
  },
};

/** Duelist: light on its feet for a while. */
export const footwork: Skill = {
  id: "footwork",
  name: "Footwork",
  category: "skill",
  description: "Quicken your feet: your speed x1.3 for a while.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Footwork",
      stat: "speed",
      op: "mul",
      value: 1.3,
      duration: 150,
      harmful: false,
    },
  },
};

/** Duelist: a point driven through the gaps in armour. */
export const puncture: Skill = {
  id: "puncture",
  name: "Puncture",
  category: "skill",
  description:
    "Drive your point through a gap in the armour (x0.9), ignoring half the target's defence.",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.9, armourPierce: 0.5 },
};

/**
 * Duelist: a light strike that knocks the main-hand weapon away for a
 * while (see disarm.ts in @jforge/battle).
 */
export const disarm: Skill = {
  id: "disarm",
  name: "Disarm",
  category: "skill",
  description:
    "Strike at an enemy's weapon hand (x0.6): for a while it fights with bare hands. Fangs, claws and fists can't be knocked away.",
  mpCost: 5,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.6, leaves: "disarm" },
};

/** The Duelist's skills. jrpg sets the order it learns them in. */
export const DUELIST_SKILLS: Skill[] = [
  lunge,
  parry,
  footwork,
  puncture,
  disarm,
];
