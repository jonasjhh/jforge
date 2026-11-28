import { describe, expect, it } from "vitest";
import { emptyLibrary, type Archetype } from "@jforge/rules/core";
import { sword } from "../catalogue/starter";
import { select } from "../select";

const type = (id: string, comesFrom?: string[]): Archetype => ({
  id,
  name: id,
  kind: "class",
  portrait: "fighter",
  baseStats: {
    maxHp: 1,
    maxMp: 0,
    attack: 1,
    magic: 0,
    defence: 0,
    spirit: 0,
    speed: 1,
  },
  weapon: sword,
  skills: [],
  traits: [],
  preferredRow: 0,
  ...(comesFrom ? { comesFrom } : {}),
});

const library = {
  ...emptyLibrary(),
  archetypes: [
    type("base"),
    type("other"),
    type("next", ["base", "other"]),
    type("lone", ["base"]),
  ],
};

describe("select", () => {
  it("given classes linked to others, when a game takes some of them, then only the links to those it takes are kept", () => {
    const ids = ["other", "next", "lone"];

    const view = select(library, ids);

    expect(view.archetypes.map((a) => [a.id, a.comesFrom])).toEqual([
      ["other", undefined],
      ["next", ["other"]],
      ["lone", undefined],
    ]);
  });

  it("given classes linked to others, when a game takes all of them, then the classes are kept as they are", () => {
    const ids = ["base", "other", "next", "lone"];

    const view = select(library, ids);

    expect(view.archetypes).toEqual(library.archetypes);
    expect(view.archetypes[2]).toBe(library.archetypes[2]);
  });
});
