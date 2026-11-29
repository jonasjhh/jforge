import * as content from "./catalogue/starter";
import { STARTER_SUMMONS, starterClassId, starterSummonId } from "./catalogue";

/**
 * The archetypes jrpg uses of the starter set: every starter class, its
 * summoned creatures and the goblin. The class graph's bases and second
 * level are in no game yet; jrpg adds its third level (content/jrpg).
 */
export const STARTER_SET: string[] = [
  ...content.playerTypes.map((def) => starterClassId(def.id)),
  ...STARTER_SUMMONS.map((def) => starterSummonId(def.id)),
  "enemy-goblin",
];

/** The starter classes and the creatures they summon: no enemies. */
export const STARTER_UNITS: string[] = STARTER_SET.filter(
  (id) => !id.startsWith("enemy-"),
);
