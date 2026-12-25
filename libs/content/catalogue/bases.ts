import type { Skill } from "@jforge/rules/core";

// The base classes' skills: two each, plain and weaker than what
// tier 1 does with the same idea. The Fighter strikes hard and
// braces, the Scout throws a knife and focuses, the Scholar casts a
// missile and mends.

/** Fighter: a heavier blow with its weapon. */
const powerStrike: Skill = {
  id: "power-strike",
  name: "Power Strike",
  category: "skill",
  description: "Put your weight behind a blow (x1.4).",
  mpCost: 3,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.4 },
};

/** Fighter: braces for a while, taking hits better. */
export const brace: Skill = {
  id: "brace",
  name: "Brace",
  category: "skill",
  description: "Brace yourself: your defence x1.5 for a good while.",
  mpCost: 2,
  target: "self",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Brace",
      stat: "defence",
      op: "mul",
      value: 1.5,
      duration: 300,
      harmful: false,
    },
  },
};

/** Scout: throws a knife at any exposed foe, as a bow reaches. */
const throwingKnife: Skill = {
  id: "throwing-knife",
  name: "Throwing Knife",
  category: "skill",
  description:
    "Throw a knife (x1.1) at the front-most foe of any column, as a bow reaches.",
  mpCost: 3,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.1, thrown: true },
};

/** Scout: steadies itself for a while, dealing more. */
export const focus: Skill = {
  id: "focus",
  name: "Focus",
  category: "skill",
  description: "Steady your aim: your attack x1.3 for a good while.",
  mpCost: 4,
  target: "self",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Focus",
      stat: "attack",
      op: "mul",
      value: 1.3,
      duration: 300,
      harmful: false,
    },
  },
};

/** Scholar: a bolt of raw magic at any exposed foe. */
const magicMissile: Skill = {
  id: "magic-missile",
  name: "Magic Missile",
  category: "spell",
  description: "A bolt of raw magic (x0.9) at one exposed foe.",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "damage", kind: "magical", element: "arcane", power: 0.9 },
};

/** Scholar: a small heal on one ally, weaker than the Healer's. */
export const mend: Skill = {
  id: "mend",
  name: "Mend",
  category: "spell",
  description: "Restores a little HP to one ally.",
  mpCost: 6,
  target: "ally",
  area: "single",
  effect: { type: "heal", power: 1.2 },
};

/** Each base class's skills, by class id. */
export const BASE_CLASS_SKILLS: Record<string, Skill[]> = {
  "class-fighter": [powerStrike, brace],
  "class-scout": [throwingKnife, focus],
  "class-scholar": [magicMissile, mend],
};

/** The base classes' skills. */
export const BASE_SKILLS: Skill[] = Object.values(BASE_CLASS_SKILLS).flat();
