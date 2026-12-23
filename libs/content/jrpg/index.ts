import type { Library } from "@jforge/rules/core";
import { WORLD_ENEMY_IDS, catalogue, select } from "../catalogue";
import { STARTER_SET } from "../picks";

export { ITEMS, type ItemDef } from "./items";

// @jforge/content/jrpg: what jrpg uses of the catalogue. A class is
// rebalanced for jrpg alone by replacing it here with a changed copy
// (`{ ...it, baseStats: { ... } }`), leaving the catalogue as it is.

/** The base classes of the class graph: one of each sets out. */
export const BASE_CLASSES: string[] = [
  "class-fighter",
  "class-scout",
  "class-scholar",
];

/** The designed tier-1 classes jrpg uses, and their summons. */
const TIER_1_SET: string[] = [
  "class-guard",
  "class-spearman",
  "class-duelist",
  "class-enchanter",
  "summon-magic-blade",
];

/** The tier-2 classes of the class graph jrpg uses, and their summons. */
const TIER_2_SET: string[] = [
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
 * tier-1 and tier-2 classes and the world's enemies.
 */
export const JRPG_ARCHETYPES: string[] = [
  ...STARTER_SET,
  ...BASE_CLASSES,
  ...TIER_1_SET,
  ...TIER_2_SET,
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

/** The towns between levels. */
export const TOWN_NAMES = [
  "Millbrook",
  "Harrowgate",
  "Saltmere",
  "Thornwick",
  "Coldharbour",
  "Emberford",
  "Ravensholt",
  "Willowmere",
];

/** jrpg's content: its archetypes and their characters. */
export function jrpgLibrary(): Library {
  return select(catalogue(), JRPG_ARCHETYPES);
}
