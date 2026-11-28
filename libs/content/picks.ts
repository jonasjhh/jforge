import * as content from "./catalogue/starter";
import { STARTER_SUMMONS, starterClassId, starterSummonId } from "./catalogue";

/**
 * The archetypes jrpg and autob both use for now: every starter class, its
 * summoned creatures and the goblin. The class graph's skill-less classes
 * are in no game yet.
 */
export const STARTER_SET: string[] = [
  ...content.playerTypes.map((def) => starterClassId(def.id)),
  ...STARTER_SUMMONS.map((def) => starterSummonId(def.id)),
  "enemy-goblin",
];
