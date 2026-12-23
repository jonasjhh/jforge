import type { Character, Library } from "@jforge/rules/core";
import { BASE_CLASSES, jrpgLibrary } from "@jforge/content/jrpg";
import type { Member } from "./run";

// Who a run can set out with.

/** The level a party sets out at, and enemies start from. */
export const START_LEVEL = 1;

export const isClass = (library: Library, character: Character) =>
  library.archetypes.some(
    (a) => a.id === character.archetypeId && a.kind === "class",
  );

export const averageLevel = (party: Member[]) =>
  Math.round(party.reduce((sum, c) => sum + c.level, 0) / party.length);

/**
 * The content a run starts from: `library` if given (tests give their
 * own), or what jrpg uses of the catalogue (@jforge/content/jrpg).
 */
export function runLibrary(library: Library | null): Library {
  return library ?? jrpgLibrary();
}

/** Every class character of the run's world. */
export function heroes(source: Library | null): Character[] {
  const world = runLibrary(source);
  return world.characters.filter((c) => isClass(world, c));
}

/** Who sets out: the hero of each base class. */
export function startingParty(source: Library | null): Character[] {
  const all = heroes(source);
  return BASE_CLASSES.flatMap(
    (id) => all.find((c) => c.archetypeId === id) ?? [],
  );
}
