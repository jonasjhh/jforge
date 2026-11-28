import type { Character, Library } from "@jforge/rules/core";
import { jrpgLibrary } from "@jforge/content/jrpg";
import { createRandom } from "@jforge/battle";
import type { Member } from "./run";
import { withGearTiers } from "./world";

// Who a run can set out with.

export const START_PARTY_SIZE = 2;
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

/** Everyone who could set out: every class character of the run's world. */
export function heroes(source: Library | null): Character[] {
  const world = withGearTiers(runLibrary(source));
  return world.characters.filter((c) => isClass(world, c));
}

/** START_PARTY_SIZE heroes drawn by the seed: who sets out if nobody chooses. */
export function drawParty(source: Library | null, seed: number): Character[] {
  const random = createRandom(seed ^ 0x9a27);
  const left = heroes(source);
  const drawn: Character[] = [];
  while (left.length > 0 && drawn.length < START_PARTY_SIZE) {
    drawn.push(left.splice(Math.floor(random() * left.length), 1)[0]!);
  }
  return drawn;
}
