import { describe, expect, it } from "vitest";
import {
  applyBonuses,
  canUse,
  canWear,
  equip,
  equippedGear,
  unequip,
} from "@jforge/rules/core";
import { blankCharacter, emptyLibrary, flatStats } from "@jforge/rules/core";
import { catalogue as starterLibrary } from "..";
import { designedLibrary } from "./designed";
import type { Gear, StatBonus } from "@jforge/rules/core";

const stats = { ...flatStats(10), maxHp: 100 };

describe("applyBonuses", () => {
  it("given no bonuses, when they are applied, then the stats are unchanged", () => {
    const result = applyBonuses(stats, []);

    expect(result).toEqual(stats);
  });

  it("given a multiplier listed before an addition, when they are applied, then the addition comes first", () => {
    const bonuses: StatBonus[] = [
      { stat: "attack", op: "mul", value: 2 },
      { stat: "attack", op: "add", value: 5 },
    ];

    const result = applyBonuses(stats, bonuses);

    expect(result.attack).toBe(30);
  });

  it("given several bonuses to one stat, when they are applied, then they stack and the other stats are left alone", () => {
    const bonuses: StatBonus[] = [
      { stat: "speed", op: "add", value: 2 },
      { stat: "speed", op: "add", value: 3 },
      { stat: "speed", op: "mul", value: 1.1 },
      { stat: "speed", op: "mul", value: 2 },
    ];

    const result = applyBonuses(stats, bonuses);

    expect(result.speed).toBe(33);
    expect(result.defence).toBe(10);
  });

  it("given bonuses that would drive stats under zero, when they are applied, then stats stop at 0 and HP at 1", () => {
    const bonuses: StatBonus[] = [
      { stat: "defence", op: "add", value: -99 },
      { stat: "maxHp", op: "mul", value: 0 },
    ];

    const result = applyBonuses(stats, bonuses);

    expect(result.defence).toBe(0);
    expect(result.maxHp).toBe(1);
  });
});

describe("equipping", () => {
  const library = starterLibrary();
  const phalanx = library.archetypes[0]!;
  const sword = library.gear.find((g) => g.id === "weapon-sword")!;
  const bow = library.gear.find((g) => g.id === "weapon-bow")!;
  const mail = library.gear.find((g) => g.id === "armour-mail")!;
  const bare = blankCharacter("c", phalanx);

  it("given a bare character, when a sword is equipped, then it goes in the weapon slot", () => {
    const armed = equip(bare, sword);

    expect(armed.gear).toEqual({ weapon: "weapon-sword" });
  });

  it("given a character with a sword, when mail is equipped, then both are worn in their own slots", () => {
    const armed = equip(bare, sword);

    const dressed = equip(armed, mail);

    expect(dressed.gear).toEqual({
      weapon: "weapon-sword",
      body: "armour-mail",
    });
  });

  it("given a character wearing a ring, when a second ring is equipped, then it goes on the other hand", () => {
    const ring = library.gear.find((g) => g.slot === "ring")!;
    const one = equip(bare, ring);

    const two = equip(one, ring);

    expect(two.gear).toEqual({ ring1: ring.id, ring2: ring.id });
  });

  it("given a character wearing two rings, when a third is equipped, then it replaces the first", () => {
    const rings = library.gear.filter((g) => g.slot === "ring");
    const two = equip(equip(bare, rings[0]!), rings[0]!);

    const three = equip(two, rings[1]!);

    expect(three.gear).toEqual({ ring1: rings[1]!.id, ring2: rings[0]!.id });
  });

  it("given a character with a sword, when a bow is equipped, then it replaces the sword", () => {
    const armed = equip(bare, sword);

    const archer = equip(armed, bow);

    expect(archer.gear).toEqual({ weapon: "weapon-bow" });
  });

  it("given a character with a sword, when the weapon slot is emptied, then nothing is worn", () => {
    const armed = equip(bare, sword);

    const emptied = unequip(armed, "weapon");

    expect(emptied.gear).toEqual({});
  });

  it("given a bare character, when an empty slot is emptied, then nothing changes", () => {
    const emptied = unequip(bare, "body");

    expect(emptied.gear).toEqual({});
  });

  it("given a character, when gear is equipped, then the character given is unchanged", () => {
    equip(bare, sword);

    expect(bare.gear).toEqual({});
  });

  it("given mail put on before a sword, when worn gear is listed, then it comes in slot order", () => {
    const worn = equip(equip(bare, mail), sword);

    const gear = equippedGear(library, worn);

    expect(gear).toEqual([sword, mail]);
  });

  it("given gear ids that are gone or in the wrong slot, when worn gear is listed, then those slots count as empty", () => {
    const odd = { ...bare, gear: { weapon: "gone", armour: "weapon-sword" } };

    const gear = equippedGear(library, odd);

    expect(gear).toEqual([]);
  });

  it("given armour filed under the accessory slot, when worn gear is listed, then that slot counts as empty", () => {
    const misfiled: Gear = { ...mail, id: "x" };
    const lib = { ...emptyLibrary(), gear: [misfiled] };

    const gear = equippedGear(lib, { ...bare, gear: { ring1: "x" } });

    expect(gear).toEqual([]);
  });
});

describe("gear restrictions", () => {
  const library = designedLibrary();
  const [aldric, mira] = library.characters;
  const gear = (id: string) => library.gear.find((g) => g.id === id)!;
  const plainBow = () => {
    const plain = { ...gear("weapon-bow") };
    delete plain.category;
    return plain;
  };

  it.each([
    ["a sentry", "a sword", 0, "weapon-sword", true],
    ["a sentry", "a bow", 0, "weapon-bow", false],
    ["a lorekeeper", "mail", 1, "armour-mail", false],
    ["a lorekeeper", "a ring", 1, "accessory-ring", true],
  ] as const)(
    "given %s and %s, when it is checked whether it can be worn, then the class's categories decide",
    (_, __, who, id, allowed) => {
      const character = [aldric, mira][who]!;

      const wearable = canWear(library, character, gear(id));

      expect(wearable).toBe(allowed);
    },
  );

  it("given gear with no category, when a class checks whether it can wear it, then it can", () => {
    const plain = plainBow();

    const wearable = canWear(library, aldric!, plain);

    expect(wearable).toBe(true);
  });

  it("given a class with no proficiency list, when it checks a bow, then it can use it", () => {
    const phalanx = library.archetypes.find((a) => a.id === "type-sentry")!;
    const open = { ...phalanx };
    delete open.proficiencies;

    const usable = canUse(open, gear("weapon-bow"));

    expect(usable).toBe(true);
  });

  it.each([
    ["plate", "plate", true],
    ["plate", "mail", true],
    ["plate", "cloth", true],
    ["mail", "leather", true],
    ["mail", "plate", false],
    ["leather", "cloth", true],
    ["leather", "mail", false],
    ["cloth", "leather", false],
  ] as const)(
    "given a class that wears up to %s, when %s armour is checked, then it is usable: %s",
    (has, category, allowed) => {
      const type = {
        ...library.archetypes.find((a) => a.id === "type-sentry")!,
        proficiencies: [has],
      };
      const armour: Gear = {
        id: "a",
        name: "A",
        slot: "body",
        category,
        bonuses: [],
      };

      const usable = canUse(type, armour);

      expect(usable).toBe(allowed);
    },
  );

  it("given no class, when a bow is checked, then it can be used", () => {
    const usable = canUse(undefined, gear("weapon-bow"));

    expect(usable).toBe(true);
  });

  it("given a sentry who equips a bow, when worn gear is listed, then the bow stays in the slot but isn't counted", () => {
    const archer = equip(aldric!, gear("weapon-bow"));

    const worn = equippedGear(library, archer);

    expect(archer.gear.weapon).toBe("weapon-bow");
    expect(worn.map((g) => g.id)).toEqual(["armour-mail"]);
  });
});
