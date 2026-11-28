import {
  toCreature,
  type Archetype,
  type Character,
  type Library,
  type StatName,
  type Stats,
} from "@jforge/rules/core";
import { AUTOB_TIERS } from "@jforge/content/autob";
import { estimatePower } from "./power";
import type { UnitDef } from "./types";

// The units of autob are characters it makes of char's classes at the
// start of a run, one of each class it sells. Each copy bought is a unit
// of a character; three of one at the same star merge into one a star
// higher.

/** A unit the player or the house owns, on the bench or on the board. */
export interface OwnedUnit {
  /** Unique within the run (the house's within its team). */
  uid: string;
  /** The character it is a copy of. */
  characterId: string;
  /** 1 to MAX_STARS. */
  stars: number;
  /** Gear it wears, by slot (gear.ts); the house's units wear none. */
  gear?: Character["gear"];
}

export const MAX_STARS = 3;
/** How many copies merge into one a star higher. */
export const MERGE_COPIES = 3;
/** What a star multiplies STAR_STATS by: 1★, 2★, 3★. */
export const STAR_POWER = [1, 1.8, 3.24] as const;
/** The stats stars raise; the rest stay the class's own. */
export const STAR_STATS: StatName[] = ["maxHp", "attack", "magic"];
/** Cost tiers: the shop's prices, from 1 (cheapest) to TIERS. */
export const TIERS = 3;

/** The classes the shop sells: every class in the library. */
export function shopClasses(library: Library): Archetype[] {
  return library.archetypes.filter((a) => a.kind === "class" && !a.obstacle);
}

/** The id of autob's character of the class `classId`. */
export const characterIdOf = (classId: string) => `autob-${classId}`;

/**
 * autob's characters: one of each class the shop sells, as char's class
 * makes it, in no gear.
 */
export function autobCharacters(library: Library): Character[] {
  return shopClasses(library).map((archetype) => ({
    id: characterIdOf(archetype.id),
    name: archetype.name,
    archetypeId: archetype.id,
    gear: {},
  }));
}

/** A character's power at 1★, which sets its price tier. */
export function characterPower(library: Library, character: Character): number {
  const def = toCreature(library, character);
  return def ? estimatePower(def) : 0;
}

/**
 * Each character's price tier, by character id: its class's tier in
 * `fixed` (AUTOB_TIERS), set by how well the class fights. A class not
 * in it takes its place among the characters ranked by power, cut into
 * TIERS equal shares, weakest first (ties by id).
 */
export function costTiers(
  library: Library,
  characters: Character[],
  fixed: Record<string, number> = AUTOB_TIERS,
): Record<string, number> {
  const ranked = characters
    .map((c) => ({ c, power: characterPower(library, c) }))
    .sort((a, b) => a.power - b.power || a.c.id.localeCompare(b.c.id));
  return Object.fromEntries(
    ranked.map(({ c }, i) => [
      c.id,
      fixed[c.archetypeId] ??
        1 + Math.floor((i * TIERS) / Math.max(ranked.length, 1)),
    ]),
  );
}

/** How many 1★ copies a unit is made of. */
export const copiesIn = (stars: number) => MERGE_COPIES ** (stars - 1);

/**
 * A unit's encounter strength: its gold cost, the price of its character
 * times the copies its star takes. Only the house's teams are measured,
 * and they wear no gear.
 */
export const strengthOf = (cost: number, stars: number) =>
  cost * copiesIn(stars);

/** What selling a unit pays back: what its copies cost. */
export const sellValue = (cost: number, stars: number) =>
  cost * copiesIn(stars);

/** A class's stats raised to a star. */
export function starStats(base: Stats, stars: number): Stats {
  const power = STAR_POWER[stars - 1] ?? 1;
  const stats = { ...base };
  for (const stat of STAR_STATS) stats[stat] = Math.round(base[stat] * power);
  return stats;
}

/** How a unit is named: its class, with its stars past the first. */
export function unitName(name: string, stars: number): string {
  return stars > 1 ? `${name} ${"★".repeat(stars)}` : name;
}

/**
 * The creature a unit fights as: its character at its star in the unit's
 * gear, under the unit's uid. Null if its character or class is gone.
 */
export function unitDef(
  library: Library,
  characters: Character[],
  unit: OwnedUnit,
): UnitDef | null {
  const character = characters.find((c) => c.id === unit.characterId);
  const archetype =
    character && library.archetypes.find((a) => a.id === character.archetypeId);
  if (!character || !archetype) return null;
  const def = toCreature(
    library,
    { ...character, id: unit.uid, gear: { ...unit.gear } },
    starStats(archetype.baseStats, unit.stars),
  );
  return def && { ...def, name: unitName(archetype.name, unit.stars) };
}
