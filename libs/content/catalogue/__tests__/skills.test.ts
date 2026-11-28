import { describe, expect, it } from "vitest";
import * as content from "../starter";
import { effectSummary, skillProblems, type Skill } from "@jforge/rules/core";

describe("the starter skills in words", () => {
  it.each<[string, Skill, string]>([
    ["the starter fireball", content.fireball, "fire damage ×1.2, plus"],
    ["the starter cure", content.cure, "removes harmful statuses and debuffs"],
  ])(
    "given %s, when it is summed up, then it reads as said",
    (_, skill, words) => {
      const summary = effectSummary(skill);

      expect(summary).toBe(words);
    },
  );

  it.each(
    [content.fireball, content.heal, content.cleave].map(
      (s) => [s.name, s] as const,
    ),
  )(
    "given the starter %s, when it is checked, then nothing is wrong",
    (_, skill) => {
      const problems = skillProblems(skill);

      expect(problems).toEqual([]);
    },
  );
});
