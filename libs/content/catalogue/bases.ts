import type { Skill } from "@jforge/rules/core";

// The base classes' skills: two each, plain and weaker than what the
// second level does with the same idea. The Squire strikes hard and
// braces, the Scout throws a knife and focuses, the Apprentice casts a
// missile and mends.

/** Squire: a heavier blow with its weapon. */
export const powerStrike: Skill = {
  id: "power-strike",
  name: "Power Strike",
  category: "skill",
  description: "Put your weight behind a blow (x1.4).",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 1.4 },
};

/** Squire: braces for a while, taking hits better. */
export const brace: Skill = {
  id: "brace",
  name: "Brace",
  category: "skill",
  description: "Brace yourself: your defence x1.5 for a while.",
  mpCost: 3,
  target: "self",
  area: "single",
  effect: {
    type: "modify",
    modifier: {
      name: "Brace",
      stat: "defence",
      op: "mul",
      value: 1.5,
      duration: 150,
      harmful: false,
    },
  },
};

/** Scout: throws a knife at any exposed foe, as a bow reaches. */
export const throwingKnife: Skill = {
  id: "throwing-knife",
  name: "Throwing Knife",
  category: "skill",
  description:
    "Throw a knife (x0.8) at the front-most foe of any column, as a bow reaches.",
  mpCost: 3,
  target: "enemy",
  area: "single",
  effect: { type: "strike", power: 0.8, thrown: true },
};

/** Scout: steadies itself for a while, dealing more. */
export const focus: Skill = {
  id: "focus",
  name: "Focus",
  category: "skill",
  description: "Steady your aim: your attack x1.3 for a while.",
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
      duration: 150,
      harmful: false,
    },
  },
};

/** Apprentice: a bolt of raw magic at any exposed foe. */
export const magicMissile: Skill = {
  id: "magic-missile",
  name: "Magic Missile",
  category: "spell",
  description: "A bolt of raw magic (x0.9) at one exposed foe.",
  mpCost: 4,
  target: "enemy",
  area: "single",
  effect: { type: "damage", kind: "magical", element: "arcane", power: 0.9 },
};

/** Apprentice: a small heal on one ally, weaker than the Healer's. */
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
  "class-squire": [powerStrike, brace],
  "class-scout": [throwingKnife, focus],
  "class-apprentice": [magicMissile, mend],
};

/** The base classes' skills. */
export const BASE_SKILLS: Skill[] = Object.values(BASE_CLASS_SKILLS).flat();
