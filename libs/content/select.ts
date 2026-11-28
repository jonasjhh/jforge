import type { Archetype, Library } from "@jforge/rules/core";

/**
 * What a game uses of `library`: the archetypes named, in `library`'s
 * order, and the characters of them. A class keeps only its links to
 * classes the game uses, so the game sees only its part of the class
 * graph. Skills and gear are all kept; a game only meets those its
 * archetypes and characters use.
 */
export function select(library: Library, archetypeIds: string[]): Library {
  const kept = new Set(archetypeIds);
  return {
    ...library,
    archetypes: library.archetypes
      .filter((a) => kept.has(a.id))
      .map((a) => withLinksTo(a, kept)),
    characters: library.characters.filter((c) => kept.has(c.archetypeId)),
  };
}

/** `archetype` with only its links to the classes in `kept`. */
function withLinksTo(archetype: Archetype, kept: Set<string>): Archetype {
  if (!archetype.comesFrom) return archetype;
  const comesFrom = archetype.comesFrom.filter((id) => kept.has(id));
  if (comesFrom.length === archetype.comesFrom.length) return archetype;
  const rest = { ...archetype };
  delete rest.comesFrom;
  return comesFrom.length > 0 ? { ...rest, comesFrom } : rest;
}
