import type { Library } from "@jforge/rules/core";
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
export const AUTOB_SKILLS: Record<string, string[]> = {
  "class-fighter": ["cleave"],
  "class-lancer": ["skewer"],
  "class-archer": ["volley"],
  "class-mage": ["fireball"],
  "class-healer": ["heal"],
  "class-chronomancer": ["haste"],
  "class-warlock": ["drain"],
  "class-rogue": ["coupDeGrace"],
  "class-paladin": ["aegis"],
  "class-geomancer": ["raise-boulder", "shatter"],
  "class-knight": ["shield-wall"],
  "class-sage": ["arcane-wave"],
};

/**
 * The gear autob drops after each round: the world's gear. Units start
 * with none, so the basic gear is left out.
 */
export const AUTOB_GEAR: string[] = WORLD_GEAR.map((g) => g.id);

/** autob's content: its archetypes, their characters and its gear. */
export function autobLibrary(): Library {
  const library = select(catalogue(), AUTOB_ARCHETYPES);
  const gear = new Set(AUTOB_GEAR);
  return {
    ...library,
    gear: library.gear.filter((g) => gear.has(g.id)),
    archetypes: library.archetypes.map((a) =>
      AUTOB_SKILLS[a.id] ? { ...a, skills: AUTOB_SKILLS[a.id]! } : a,
    ),
  };
}
