import type { Library } from "@jforge/rules/core";
import { catalogue, select } from "../catalogue";
import { STARTER_UNITS } from "../picks";

// @jforge/content/autob: what autob uses of the catalogue. A class is
// rebalanced for autob alone by replacing it here with a changed copy
// (`{ ...it, baseStats: { ... } }`), leaving the catalogue as it is.

/**
 * The archetypes autob uses: the classes its shop sells and the house's
 * teams are made of, and what they summon. autob has no enemy types.
 */
export const AUTOB_ARCHETYPES: string[] = [...STARTER_UNITS];

/** autob's content: its archetypes and their characters. */
export function autobLibrary(): Library {
  return select(catalogue(), AUTOB_ARCHETYPES);
}
