import { describe, expect, it } from "vitest";
import {
  archetypeOf,
  archetypeSkills,
  characterStats,
  characterWeapon,
  compileRoster,
  isCreature,
  toCreature,
  type Character,
} from "@jforge/rules/core";
import { WORLD_ENEMIES } from "..";
import { designedLibrary } from "./designed";

const library = designedLibrary();
const [aldric, mira, goblin] = library.characters as [
  Character,
  Character,
  Character,
];
const phalanx = library.archetypes.find((a) => a.id === "type-sentry")!;
const sage = library.archetypes.find((a) => a.id === "type-lorekeeper")!;
const orphan: Character = { ...aldric, id: "lost", archetypeId: "gone" };

describe("archetypeOf", () => {
  it("given a character of a known type, when its type is looked up, then that type is found", () => {
    const found = archetypeOf(library, aldric);

    expect(found).toBe(phalanx);
  });

  it("given a character whose type is gone, when its type is looked up, then nothing is found", () => {
    const found = archetypeOf(library, orphan);

    expect(found).toBeUndefined();
  });
});

describe("characterStats", () => {
  it("given a sentry with a sword and chain mail, when its stats are worked out, then the gear's bonuses go on top of the type's stats", () => {
    const stats = characterStats(library, aldric)!;

    // Sentry: 16 attack; Iron Sword +6.
    expect(stats.base.attack).toBe(16);
    expect(stats.total.attack).toBe(22);
    // Chain Mail: +5 defence, speed x0.95.
    expect(stats.base.defence).toBe(12);
    expect(stats.total.defence).toBe(17);
    expect(stats.total.speed).toBe(Math.round(stats.base.speed * 0.95));
  });

  it("given a character with no gear on, when its stats are worked out, then they equal the type's stats", () => {
    const unarmed = { ...aldric, gear: {} };

    const stats = characterStats(library, unarmed)!;

    expect(stats.total).toEqual(phalanx.baseStats);
  });

  it("given stats to start from, when a character's stats are worked out, then the gear goes on top of those instead", () => {
    const base = { ...phalanx.baseStats, attack: 30 };

    const stats = characterStats(library, aldric, base)!;

    expect(stats.base).toEqual(base);
    expect(stats.total.attack).toBe(36);
  });

  it("given a character whose type is gone, when its stats are worked out, then there are none", () => {
    const stats = characterStats(library, orphan);

    expect(stats).toBeNull();
  });
});

describe("archetypeSkills", () => {
  it("given an archetype with skills, when its skills are listed, then each one comes in the order listed", () => {
    const skills = archetypeSkills(library, sage);

    expect(skills.map((s) => s.name)).toEqual(["Firebolt", "Heal", "Fireball"]);
  });

  it("given an archetype listing a skill that no longer exists, when its skills are listed, then that skill is skipped", () => {
    const type = { ...sage, skills: ["gone"] };

    const skills = archetypeSkills(library, type);

    expect(skills).toEqual([]);
  });
});

describe("characterWeapon", () => {
  it("given a character with a weapon equipped, when its weapon is found, then it is that weapon", () => {
    const weapon = characterWeapon(library, phalanx, aldric);

    expect(weapon.name).toBe("Iron Sword");
  });

  it("given a character with no weapon, when its weapon is found, then it is the type's own attack", () => {
    const unarmed = { ...aldric, gear: {} };

    const weapon = characterWeapon(library, phalanx, unarmed);

    expect(weapon).toBe(phalanx.weapon);
  });
});

describe("toCreature", () => {
  it("given a party character, when it is compiled, then it is a creature a battle accepts", () => {
    const def = toCreature(library, mira)!;

    expect(isCreature(def)).toBe(true);
    expect(def).toMatchObject({
      id: "char-unit-2",
      name: "Ilse",
      portrait: "mage",
      preferredRow: 2,
      stats: characterStats(library, mira)!.total,
    });
    expect(def.skills?.map((s) => s.name)).toEqual([
      "Firebolt",
      "Heal",
      "Fireball",
    ]);
  });

  it("given an enemy character, when it is compiled, then it carries no threat, which each game estimates", () => {
    const def = toCreature(library, goblin)!;

    expect(def).not.toHaveProperty("threat");
    expect(def).not.toHaveProperty("targeting");
  });

  it("given an enemy with doubled stats, when it is compiled, then it fights with the doubled stats", () => {
    const type = archetypeOf(library, goblin)!;
    const doubled = Object.fromEntries(
      Object.entries(type.baseStats).map(([stat, v]) => [stat, v * 2]),
    ) as typeof type.baseStats;

    const high = toCreature(library, goblin, doubled)!;

    expect(high.stats).toEqual(characterStats(library, goblin, doubled)!.total);
    expect(high.stats.attack).toBeGreaterThan(type.baseStats.attack);
  });

  it("given a character whose type is gone, when it is compiled, then there is no creature", () => {
    const def = toCreature(library, orphan);

    expect(def).toBeNull();
  });
});

describe("compileRoster", () => {
  it("given heroes and monsters, when the roster is compiled, then they are sorted into the party and the monster pool", () => {
    const roster = compileRoster(library);

    expect(roster.party.map((d) => d.name)).toEqual([
      "Bram",
      "Ilse",
      ...library.characters.slice(3, -WORLD_ENEMIES.length).map((c) => c.name),
    ]);
    expect(roster.monsters.map((d) => d.name)).toEqual([
      "Goblin",
      ...WORLD_ENEMIES.map((a) => a.name),
    ]);
  });

  it("given a character whose type is gone, when the roster is compiled, then it is left out", () => {
    const roster = compileRoster({ ...library, characters: [orphan] });

    expect(roster).toEqual({ party: [], monsters: [] });
  });
});

describe("a creature's armour", () => {
  it("given a sentry in chain mail, when it is compiled, then it carries the defence the mail adds", () => {
    const creature = toCreature(library, aldric);

    expect(creature?.armour).toBe(5);
  });

  it("given a character with only a weapon, when it is compiled, then it wears no armour", () => {
    const bare = { ...aldric, gear: { weapon: aldric.gear.weapon } };

    const creature = toCreature(library, bare);

    expect(creature).not.toBeNull();
    expect(creature?.armour).toBeUndefined();
  });

  it("given a creature with armour that is no number, when it is checked, then it is refused", () => {
    const creature = toCreature(library, aldric)!;

    const ok = isCreature({ ...creature, armour: "mail" });

    expect(ok).toBe(false);
  });
});
