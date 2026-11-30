import { describe, expect, it } from "vitest";
import { blankArchetype, emptyLibrary, parseLibrary } from "../library";
import type { Archetype, Library } from "../types";
import { skill } from "./skill";

describe("blankArchetype", () => {
  it.each([
    ["class", "New class", "fighter", "Fists", "blunt"],
    ["enemy", "New enemy", "slime", "Claws", "slash"],
    ["summon", "New summon", "slime", "Claws", "slash"],
  ] as const)(
    "given the kind %s, when a blank archetype is made, then it is a %s with the %s portrait and %s dealing %s damage",
    (kind, name, portrait, weapon, damageType) => {
      const archetype = blankArchetype("t", kind);

      expect(archetype).toEqual({
        id: "t",
        name,
        kind,
        portrait,
        baseStats: {
          maxHp: 100,
          maxMp: 20,
          attack: 15,
          magic: 10,
          defence: 10,
          spirit: 10,
          speed: 10,
        },
        weapon: {
          id: "t-weapon",
          name: weapon,
          columns: 1,
          depth: 1,
          damageType,
          kind: "melee",
        },
        skills: [],
        traits: [],
        preferredRow: 0,
      });
    },
  );
});

/**
 * A library using every optional field parseLibrary checks: a class with
 * a skill, a trait, proficiencies, passives, an off hand and where it comes
 * from; an enemy; a summon; a shield and a ring; and a character of the
 * class wearing both.
 */
const sound = (): Library => {
  const hero: Archetype = {
    ...blankArchetype("hero", "class"),
    skills: ["bolt"],
    traits: ["beast"],
    proficiencies: ["sword", "shield"],
    passives: ["strong"],
    comesFrom: ["other"],
    obstacle: false,
  };
  return {
    ...emptyLibrary(),
    skills: [skill("bolt")],
    gear: [
      {
        id: "shield",
        name: "Shield",
        slot: "offHand",
        category: "shield",
        block: 0.5,
        bonuses: [
          { stat: "defence", op: "add", value: 2 },
          { stat: "speed", op: "mul", value: 0.9 },
        ],
      },
      { id: "ring", name: "Ring", slot: "ring", bonuses: [] },
    ],
    archetypes: [
      hero,
      blankArchetype("foe", "enemy"),
      blankArchetype("pet", "summon"),
    ],
    characters: [
      {
        id: "c",
        name: "Hero",
        archetypeId: "hero",
        gear: { offHand: "shield", ring1: "ring" },
      },
      { id: "f", name: "Foe", archetypeId: "foe", gear: {} },
    ],
  };
};

type Json = Record<string, unknown>;
/** The sound library as JSON, with `change` made to a copy of it first. */
const changed = (change: (lib: Json & Library) => void): string => {
  const lib = structuredClone(sound()) as Json & Library;
  change(lib);
  return JSON.stringify(lib);
};
const gear0 = (lib: Library) => lib.gear[0] as unknown as Json;
const hero = (lib: Library) => lib.archetypes[0] as unknown as Json;
const char0 = (lib: Library) => lib.characters[0] as unknown as Json;

describe("parseLibrary", () => {
  it("given a library using every optional field, when it is saved and read back, then it is unchanged", () => {
    const library = sound();

    const back = parseLibrary(JSON.stringify(library));

    expect(back).toEqual(library);
  });

  it.each([
    ["no block", (lib: Library) => delete gear0(lib).block],
    ["a block of 0", (lib: Library) => (gear0(lib).block = 0)],
    ["a block of 1", (lib: Library) => (gear0(lib).block = 1)],
    ["no category", (lib: Library) => delete gear0(lib).category],
    ["no passives", (lib: Library) => delete hero(lib).passives],
    ["no proficiencies", (lib: Library) => delete hero(lib).proficiencies],
    ["no obstacle flag", (lib: Library) => delete hero(lib).obstacle],
    [
      "an off hand",
      (lib: Library) =>
        (hero(lib).offHand = { ...lib.archetypes[0]!.weapon, id: "left" }),
    ],
  ])(
    "given the sound library with %s, when it is parsed, then it is read",
    (_, change) => {
      const text = changed(change);

      const library = parseLibrary(text);

      expect(library).not.toBeNull();
    },
  );

  it.each([
    [
      "a skill with no name",
      (lib: Library) => delete (lib.skills[0] as unknown as Json).name,
    ],
    ["gear with a numeric id", (lib: Library) => (gear0(lib).id = 3)],
    ["gear with no name", (lib: Library) => delete gear0(lib).name],
    ["a block below 0", (lib: Library) => (gear0(lib).block = -0.1)],
    ["a block above 1", (lib: Library) => (gear0(lib).block = 1.1)],
    ["a block in words", (lib: Library) => (gear0(lib).block = "half")],
    ["no bonuses", (lib: Library) => delete gear0(lib).bonuses],
    [
      "a bonus that is a list",
      (lib: Library) => (gear0(lib).bonuses = [["defence", "add", 2]]),
    ],
    [
      "a bonus of an unknown kind",
      (lib: Library) =>
        (gear0(lib).bonuses = [{ stat: "defence", op: "pow", value: 2 }]),
    ],
    [
      "a bonus of no amount",
      (lib: Library) =>
        (gear0(lib).bonuses = [{ stat: "defence", op: "add", value: "2" }]),
    ],
    ["a type of unknown kind", (lib: Library) => (hero(lib).kind = "boss")],
    ["a type with no portrait", (lib: Library) => (hero(lib).portrait = 3)],
    [
      "a stat in words",
      (lib: Library) => ((hero(lib).baseStats as Json).speed = "fast"),
    ],
    [
      "a missing stat",
      (lib: Library) => delete (hero(lib).baseStats as Json).speed,
    ],
    ["no base weapon", (lib: Library) => (hero(lib).weapon = "fists")],
    ["an off hand that is a number", (lib: Library) => (hero(lib).offHand = 3)],
    [
      "a skill named by number",
      (lib: Library) => (hero(lib).skills = ["bolt", 3]),
    ],
    ["no preferred row", (lib: Library) => delete hero(lib).preferredRow],
    [
      "an unknown proficiency beside a known one",
      (lib: Library) => (hero(lib).proficiencies = ["sword", "hat"]),
    ],
    [
      "proficiencies that are not a list",
      (lib: Library) => (hero(lib).proficiencies = "sword"),
    ],
    [
      "an unknown passive beside a known one",
      (lib: Library) => (hero(lib).passives = ["strong", "flying"]),
    ],
    [
      "passives that are not a list",
      (lib: Library) => (hero(lib).passives = "strong"),
    ],
    [
      "an obstacle flag in words",
      (lib: Library) => (hero(lib).obstacle = "yes"),
    ],
    [
      "a class it comes from named by number",
      (lib: Library) => (hero(lib).comesFrom = ["other", 3]),
    ],
    ["a character with no name", (lib: Library) => delete char0(lib).name],
    [
      "a character's gear as a list",
      (lib: Library) => (char0(lib).gear = ["ring"]),
    ],
    [
      "a character's gear named by number",
      (lib: Library) => (char0(lib).gear = { ring1: "ring", ring2: 3 }),
    ],
    [
      "a bad character after a good one",
      (lib: Library) =>
        ((lib.characters[1] as unknown as Json).archetypeId = 3),
    ],
  ])(
    "given the sound library with %s, when it is parsed, then there is no library",
    (_, change) => {
      const text = changed(change);

      const library = parseLibrary(text);

      expect(library).toBeNull();
    },
  );
});
