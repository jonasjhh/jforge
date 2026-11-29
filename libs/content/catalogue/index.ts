import type { Library } from "@jforge/rules/core";
import { designs } from "./designs";
import { withClassHeroes, withStarterClasses } from "./classes";
import { withWorldContent } from "./world";

// @jforge/content/catalogue: every class, enemy type, summon, skill, piece of gear
// and character there is. A game takes what it uses of it (see select.ts
// and each game's folder); char's codex shows all of it.

/**
 * All the content: the catalogue's own designs, the starter classes, a
 * hero of each third-level class, and the world's enemies and gear.
 */
export function catalogue(): Library {
  return withWorldContent(withClassHeroes(withStarterClasses(designs())));
}

export {
  BASIC_ARMOUR,
  STARTER_SUMMONS,
  STARTER_HEROES,
  CLASS_HEROES,
  basicGear,
  basicWeapon,
  classFromStarter,
  summonFromStarter,
  starterClassId,
  starterClasses,
  starterSummonId,
  starterHeroId,
  starterWeaponId,
  starterKit,
  withCreatureSource,
  withClassHeroes,
  withStarterClasses,
} from "./classes";
export {
  WORLD_ENEMIES,
  WORLD_ENEMY_IDS,
  WORLD_GEAR,
  WORLD_SKILLS,
  withWorldContent,
} from "./world";
export { select } from "../select";
