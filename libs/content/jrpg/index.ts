import type { Library } from "@jforge/rules/core";
import { WORLD_ENEMY_IDS, catalogue, select } from "../catalogue";
import { STARTER_SET } from "../picks";

// @jforge/content/jrpg: what jrpg uses of the catalogue. A class is
// rebalanced for jrpg alone by replacing it here with a changed copy
// (`{ ...it, baseStats: { ... } }`), leaving the catalogue as it is.

/** The base classes of the class graph, which jrpg uses. */
export const BASE_SET: string[] = [
  "class-squire",
  "class-scout",
  "class-apprentice",
];

/** The designed second-level classes of the class graph, which jrpg uses. */
export const SECOND_LEVEL_SET: string[] = [
  "class-warrior",
  "class-spearman",
  "class-duelist",
];

/** The third-level classes of the class graph jrpg uses, and their summons. */
export const THIRD_LEVEL_SET: string[] = [
  "class-eldritch-knight",
  "class-spellblade",
  "class-ranger",
  "summon-falcon",
  "class-necromancer",
  "summon-skeleton",
  "class-druid",
  "class-stormcaller",
  "class-cleric",
  "class-berserker",
  "class-assassin",
  "class-frostguard",
  "class-monk",
  "class-elementalist",
  "class-dragoon",
];

/**
 * The archetypes jrpg uses: the starter set, the base, designed
 * second-level and third-level classes and the world's enemies.
 */
export const JRPG_ARCHETYPES: string[] = [
  ...STARTER_SET,
  ...BASE_SET,
  ...SECOND_LEVEL_SET,
  ...THIRD_LEVEL_SET,
  ...WORLD_ENEMY_IDS,
];

/** Names for travellers of classes without a hero, and when the list runs out. */
export const TRAVELLER_NAMES = [
  "Ansel",
  "Bryn",
  "Corin",
  "Dara",
  "Edda",
  "Finn",
  "Greta",
  "Ilse",
  "Joss",
  "Kell",
  "Lior",
  "Maren",
  "Nico",
  "Oona",
  "Perrin",
  "Quill",
];

/** jrpg's content: its archetypes and their characters. */
export function jrpgLibrary(): Library {
  return select(catalogue(), JRPG_ARCHETYPES);
}
