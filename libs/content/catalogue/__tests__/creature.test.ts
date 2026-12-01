import { describe, expect, it } from "vitest";
import { creatureOf, isCreature } from "@jforge/rules/core";
import { catalogue } from "..";
import * as content from "../starter";

const { boulder, warrior, imp, playerTypes } = content;

describe("isCreature", () => {
  it("given the starter classes and creatures, when they are checked, then each is a creature", () => {
    const types = [...playerTypes, imp, boulder];

    const rejected = types.filter((t) => !isCreature(t));

    expect(rejected).toEqual([]);
  });

  it.each([
    ["not an object", "warrior"],
    ["no name", { ...warrior, name: undefined }],
    ["no stats", { ...warrior, stats: undefined }],
    [
      "a missing stat",
      { ...warrior, stats: { ...warrior.stats, speed: undefined } },
    ],
    [
      "a stat that is not a number",
      { ...warrior, stats: { ...warrior.stats, attack: "9" } },
    ],
    ["no HP", { ...warrior, stats: { ...warrior.stats, maxHp: 0 } }],
    ["no weapon", { ...warrior, weapon: undefined }],
    [
      "an unknown damage type",
      { ...warrior, weapon: { ...warrior.weapon, damageType: "love" } },
    ],
    [
      "a bad reach",
      { ...warrior, weapon: { ...warrior.weapon, columns: "all" } },
    ],
    ["skills that are not a list", { ...warrior, skills: "cleave" }],
    [
      "a skill with no effect",
      { ...warrior, skills: [{ id: "x", name: "X" }] },
    ],
  ])(
    "given a value with %s, when it is checked, then it is rejected",
    (_, value) => {
      const result = isCreature(value);

      expect(result).toBe(false);
    },
  );
});

describe("the world's Viper", () => {
  it("given the catalogue, when the Viper is compiled, then it is immune to poison", () => {
    const library = catalogue();

    const viper = creatureOf(library, "enemy-viper")!;

    expect(viper.resistances).toEqual({ poison: 0 });
  });
});
