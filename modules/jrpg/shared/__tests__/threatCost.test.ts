import { describe, expect, it } from "vitest";
import { estimateThreat } from "@jforge/battle";
import { jrpgLibrary } from "@jforge/content/jrpg";
import { levelledDef } from "../growth";

const library = jrpgLibrary();

/** The enemy of this archetype at `level`. */
const enemy = (id: string, level: number) =>
  levelledDef(
    library,
    library.characters.find((c) => c.archetypeId === id)!,
    level,
  )!;

describe("threatCost", () => {
  it.each([
    ["enemy-priest", 1.3],
    ["enemy-bandit", 1.2],
    ["enemy-witch", 1.2],
    ["enemy-cultist", 1.2],
    ["enemy-imp", 1.2],
    ["enemy-raider", 1.1],
    ["enemy-slime", 1],
    ["enemy-spider", 1],
    ["enemy-wolf", 1],
  ])(
    "given the %s at levels 1 and 20, when it is levelled, then it costs x%d its estimated threat",
    (id, factor) => {
      const defs = [enemy(id, 1), enemy(id, 20)];

      const ratios = defs.map((def) => def.threat! / estimateThreat(def));

      for (const ratio of ratios) expect(ratio).toBeCloseTo(factor);
    },
  );
});
