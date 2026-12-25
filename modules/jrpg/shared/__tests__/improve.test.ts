import { describe, expect, it } from "vitest";
import { jrpgLibrary } from "@jforge/content/jrpg";
import { TALENT_TREES, treeSkills } from "../talents";
import { improvedSkill, maxSkillLevel, strongerFactor } from "../improve";

const library = jrpgLibrary();
const skillOf = (id: string) => library.skills.find((s) => s.id === id)!;
const at = (id: string, level: number) => improvedSkill(skillOf(id), level);

describe("strongerFactor", () => {
  it.each([
    [1.3, 2, 1.6],
    [0.5, 2, 0.33],
    [1, 2, 1],
  ])(
    "given a multiplier of %d, when it is made %d times as strong, then it is %d",
    (factor, by, expected) => {
      const stronger = strongerFactor(factor, by);

      expect(stronger).toBe(expected);
    },
  );
});

describe("improvedSkill", () => {
  it.each([
    ["power-strike", { power: 2.1 }],
    ["execute", { execute: 0.3 }],
    ["mend", { power: 1.8 }],
    ["brace", { modifier: { value: 1.75, duration: 300 } }],
    ["brittle-armour", { modifier: { value: 0.4, less: 15 } }],
    ["frenzy", { status: { dealt: 1.6, speed: 1.75, power: 0 } }],
    ["enfeeble", { status: { dealt: 0.61 } }],
    ["hunters-mark", { status: { taken: 1.75 } }],
    ["ward", { status: { taken: 0.31 } }],
    ["firewall", { ground: { power: 0.45 } }],
    ["reinforce-armour", { factor: 3.25, least: 9 }],
    ["prolong", { share: 0.75 }],
    ["evocation", { amount: 38 }],
    ["bear-form", { form: { maxHp: 1.75, attack: 1.9, defence: 1.75 } }],
    ["unravel", { power: 0.75, unravel: 3.75 }],
    ["arcane-wave", { power: 2.25, split: 3 }],
    ["sacrifice", { modifier: { value: 1.75 } }],
    ["summon-magic-blade", { attackPerMagic: 3 }],
  ])(
    "given %s, when it is improved to level 6, then it is half as strong again for the same MP",
    (id, effect) => {
      const better = at(id, 6);

      expect(better.effect).toMatchObject(effect);
      expect(better.mpCost).toBe(skillOf(id).mpCost);
    },
  );

  it("given a Frenzy, when it is improved, then the damage it lets through stays the same", () => {
    const better = at("frenzy", 10);

    expect(better.effect).toHaveProperty("status.taken", 1.25);
  });

  it("given a Skeleton to raise, when the skill is improved, then its HP and attack grow and its speed doesn't", () => {
    const [plain, better] = [1, 6].map((level) => {
      const { effect } = at("raise-skeleton", level);
      return effect.type === "summon" ? effect.creature.stats : null;
    });

    expect(better!.maxHp).toBe(Math.round(plain!.maxHp * 1.5));
    expect(better!.attack).toBe(Math.round(plain!.attack * 1.5));
    expect(better!.speed).toBe(plain!.speed);
    expect(at("raise-skeleton", 6).description).toContain("HP and damage ×1.5");
  });

  it.each([
    ["cure", 3, 3],
    ["mirror-image", 4, 3],
    ["garrote", 4, 3],
  ])(
    "given %s, with nothing to strengthen, when it is improved past level %i, then it stops at %i MP",
    (id, max, mpCost) => {
      const better = at(id, 10);

      expect(maxSkillLevel(skillOf(id))).toBe(max);
      expect(better.mpCost).toBe(mpCost);
    },
  );

  it("given a skill at level 1, when it is read, then it is as designed", () => {
    const same = at("power-strike", 1);

    expect(same).toBe(skillOf("power-strike"));
  });

  it("given every skill of every tree, when each is improved a level at a time, then every level changes it", () => {
    const ids = Object.values(TALENT_TREES).flatMap(treeSkills);
    const numbers = (id: string, level: number) => {
      const { effect, mpCost } = at(id, level);
      return JSON.stringify([effect, mpCost]);
    };

    const idle = ids.flatMap((id) =>
      Array.from({ length: maxSkillLevel(skillOf(id)) - 1 }, (_, i) => i + 1)
        .filter((level) => numbers(id, level) === numbers(id, level + 1))
        .map((level) => `${id} ${level}`),
    );

    expect(idle).toEqual([]);
  });
});
