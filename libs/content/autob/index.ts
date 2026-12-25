import type { GearKind, Library, Skill } from "@jforge/rules/core";
import { WORLD_GEAR, catalogue, select } from "../catalogue";
import { STARTER_UNITS } from "../picks";

// @jforge/content/autob: what autob uses of the catalogue. A class is
// rebalanced for autob alone by replacing it here with a changed copy
// (`{ ...it, baseStats: { ... } }`), leaving the catalogue as it is.

/**
 * The archetypes autob uses: the classes its shop sells and the house's
 * teams are made of, and what they summon. autob has no enemy types.
 */
export const AUTOB_ARCHETYPES: string[] = [...STARTER_UNITS];

/**
 * The one skill each class casts in autob, by class id, so a unit is
 * read at a glance. The Geomancer alone has two: Raise Boulder puts a
 * boulder by its target and Shatter blows it up, a combo that is one
 * move in two casts.
 */
const AUTOB_SKILLS: Record<string, string[]> = {
  "class-warrior": ["cleave"],
  "class-lancer": ["skewer"],
  "class-archer": ["volley"],
  "class-mage": ["arcane-explosion"],
  "class-healer": ["heal"],
  "class-chronomancer": ["haste"],
  "class-warlock": ["drain"],
  "class-rogue": ["coupDeGrace"],
  "class-paladin": ["aegis"],
  "class-geomancer": ["raise-boulder", "shatter"],
  "class-phalanx": ["shield-wall"],
  "class-sage": ["arcane-wave"],
};

/**
 * Each class's price tier in autob's shop, by class id: the strongest
 * classes in 3v3 duels cost the most, so a weak class is a cheap pick
 * rather than a bad one. Every shop class must be here
 * (a test checks); one missing would take the middle tier.
 */
export const AUTOB_TIERS: Record<string, number> = {
  "class-warrior": 3,
  "class-lancer": 3,
  "class-rogue": 3,
  "class-paladin": 3,
  "class-archer": 2,
  "class-phalanx": 2,
  "class-geomancer": 2,
  "class-healer": 2,
  "class-sage": 1,
  "class-warlock": 1,
  "class-chronomancer": 1,
  "class-mage": 1,
};

/** The kinds of gear autob's units wear (the game's AUTOB_SLOTS). */
const AUTOB_KINDS: GearKind[] = ["weapon", "offHand", "body", "ring"];

/**
 * The gear autob drops after each round: the world's gear of the kinds
 * its units wear. Units start with none, so the basic gear is left out.
 */
const AUTOB_GEAR: string[] = WORLD_GEAR.filter((g) =>
  AUTOB_KINDS.includes(g.slot),
).map((g) => g.id);

/**
 * How long a class's buff lasts in autob, by skill id, where that isn't
 * the catalogue's: its price tiers go by these.
 */
const AUTOB_DURATIONS: Record<string, number> = {
  haste: 150,
  "shield-wall": 150,
};

/** `skill` lasting as long as it does in autob. */
function inAutob(skill: Skill): Skill {
  const duration = AUTOB_DURATIONS[skill.id];
  const { effect } = skill;
  if (duration === undefined || effect.type !== "modify") return skill;
  return {
    ...skill,
    effect: { ...effect, modifier: { ...effect.modifier, duration } },
  };
}

/** autob's content: its archetypes, their characters and its gear. */
export function autobLibrary(): Library {
  const library = select(catalogue(), AUTOB_ARCHETYPES);
  const gear = new Set(AUTOB_GEAR);
  return {
    ...library,
    skills: library.skills.map(inAutob),
    gear: library.gear.filter((g) => gear.has(g.id)),
    archetypes: library.archetypes.map((a) =>
      AUTOB_SKILLS[a.id] ? { ...a, skills: AUTOB_SKILLS[a.id]! } : a,
    ),
  };
}
