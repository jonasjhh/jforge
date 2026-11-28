import {
  STAT_NAMES,
  characterStats,
  type Library,
  type Stats,
} from "@jforge/rules/core";

/**
 * The top of each stat's bar: the highest value of that stat among the
 * library's types and its characters in their gear, so bars compare
 * across everything shown. At least 1, so a bar never divides by 0.
 */
export function statScale(library: Library): Stats {
  const all: Stats[] = [
    ...library.archetypes.map((a) => a.baseStats),
    ...library.characters.flatMap((c) => {
      const stats = characterStats(library, c);
      return stats ? [stats.total] : [];
    }),
  ];
  return Object.fromEntries(
    STAT_NAMES.map((stat) => [stat, Math.max(1, ...all.map((s) => s[stat]))]),
  ) as Stats;
}
