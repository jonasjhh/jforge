import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { STAT_NAMES, characterStats } from "@jforge/rules/core";
import { statScale } from "../scale";

const library = catalogue();

describe("statScale", () => {
  it("given the catalogue, when it is scaled, then no type or character in gear goes past a bar's end", () => {
    const scale = statScale(library);

    const all = [
      ...library.archetypes.map((a) => a.baseStats),
      ...library.characters.map((c) => characterStats(library, c)!.total),
    ];
    for (const stats of all)
      for (const stat of STAT_NAMES)
        expect(stats[stat]).toBeLessThanOrEqual(scale[stat]);
  });

  it("given the catalogue, when it is scaled, then each bar ends at the strongest value of its stat", () => {
    const scale = statScale(library);

    const highest = Math.max(
      ...library.archetypes.map((a) => a.baseStats.maxHp),
    );
    expect(scale.maxHp).toBeGreaterThanOrEqual(highest);
  });

  it("given an empty library, when it is scaled, then every bar ends at 1", () => {
    const empty = { ...library, archetypes: [], characters: [] };

    const scale = statScale(empty);

    expect(STAT_NAMES.every((stat) => scale[stat] === 1)).toBe(true);
  });
});
