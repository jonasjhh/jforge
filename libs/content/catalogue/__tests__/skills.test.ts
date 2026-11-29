import { describe, expect, it } from "vitest";
import * as content from "../starter";
import { catalogue } from "..";
import {
  effectSummary,
  isSpell,
  skillProblems,
  type Skill,
} from "@jforge/rules/core";

describe("spells and skills", () => {
  it("given the catalogue, when its skills are read, then each says whether it is a spell or a skill", () => {
    const skills = catalogue().skills;

    const unstated = skills.filter((s) => !s.category).map((s) => s.id);

    expect(unstated).toEqual([]);
  });

  it.each([
    ["shadow-edge", true],
    ["blink-strike", true],
    ["war-cry", true],
    ["blood-pact", true],
    ["garrote", false],
    ["shadowstep", false],
    ["judgment", false],
    ["release-falcon", false],
  ])(
    "given %s, when it is checked for a spell, then the answer is %s",
    (id, spell) => {
      const skill = catalogue().skills.find((s) => s.id === id)!;

      const answer = isSpell(skill);

      expect(answer).toBe(spell);
    },
  );
});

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
