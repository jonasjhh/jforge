import { describe, expect, it } from "vitest";
import { AUTOB_TIERS, autobLibrary } from "@jforge/content/autob";
import { castable } from "../fighter";
import {
  DEFAULT_TIER,
  STAR_POWER,
  TIERS,
  copiesIn,
  autobCharacters,
  characterIdOf,
  costTiers,
  strengthOf,
  sellValue,
  shopClasses,
  starStats,
  unitDef,
  unitName,
} from "../units";

const library = autobLibrary();
const characters = autobCharacters(library);

describe("shopClasses", () => {
  it("given the starter library, when the shop's classes are listed, then they are its classes and no enemies", () => {
    const classes = shopClasses(library);

    expect(classes.length).toBeGreaterThan(0);
    expect(classes.every((a) => a.kind === "class")).toBe(true);
  });
});

describe("autobCharacters", () => {
  it("given autob's content, when its characters are made, then there is one of each class the shop sells, in no gear", () => {
    const made = autobCharacters(library);

    expect(made).toEqual(
      shopClasses(library).map((a) => ({
        id: characterIdOf(a.id),
        name: a.name,
        archetypeId: a.id,
        gear: {},
      })),
    );
  });
});

describe("costTiers", () => {
  it("given the starter library, when tiers are set, then every tier has characters", () => {
    const tiers = costTiers(characters);

    const used = new Set(Object.values(tiers));
    expect([...used].sort()).toEqual(
      Array.from({ length: TIERS }, (_, i) => i + 1),
    );
  });

  it("given the starter library, when tiers are set, then the Fighter costs more than the Mage", () => {
    const tiers = costTiers(characters);

    expect(tiers["autob-class-fighter"]).toBeGreaterThan(
      tiers["autob-class-mage"]!,
    );
  });

  it("given the starter library, when the shop's classes are listed, then each has a tier of its own in AUTOB_TIERS", () => {
    const classes = shopClasses(library);

    expect(classes.filter((a) => !(a.id in AUTOB_TIERS))).toEqual([]);
  });

  it("given a class missing from the fixed tiers, when tiers are set, then it takes the default tier", () => {
    const tiers = costTiers(characters, {});

    expect(new Set(Object.values(tiers))).toEqual(new Set([DEFAULT_TIER]));
  });

  it("given no characters, when tiers are set, then there are none", () => {
    const tiers = costTiers([]);

    expect(tiers).toEqual({});
  });
});

describe("copiesIn, strengthOf and sellValue", () => {
  it.each([
    [1, 1],
    [2, 3],
    [3, 9],
  ])(
    "given a %i-star unit, when its copies are counted, then it is %i",
    (stars, copies) => {
      const result = copiesIn(stars);

      expect(result).toBe(copies);
    },
  );

  it.each([
    [1, 2],
    [2, 6],
    [3, 18],
  ])(
    "given a %i-star unit of a 2-gold character, when its encounter strength is asked, then it is %i gold",
    (stars, gold) => {
      const strength = strengthOf(2, stars);

      expect(strength).toBe(gold);
    },
  );

  it("given a 2-star unit of a 2-gold character, when it is sold, then it pays 6", () => {
    const value = sellValue(2, 2);

    expect(value).toBe(6);
  });
});

describe("starStats", () => {
  it("given a 2-star unit, when its stats are raised, then HP, attack and magic grow and the rest stay", () => {
    const base = {
      maxHp: 100,
      maxMp: 10,
      attack: 10,
      magic: 5,
      defence: 4,
      spirit: 3,
      speed: 10,
    };

    const stats = starStats(base, 2);

    expect(stats).toEqual({
      ...base,
      maxHp: 100 * STAR_POWER[1],
      attack: 10 * STAR_POWER[1],
      magic: Math.round(5 * STAR_POWER[1]),
    });
  });

  it("given an unknown star, when stats are raised, then they stay as they are", () => {
    const base = {
      maxHp: 100,
      maxMp: 10,
      attack: 10,
      magic: 5,
      defence: 4,
      spirit: 3,
      speed: 10,
    };

    const stats = starStats(base, 9);

    expect(stats).toEqual(base);
  });
});

describe("unitName", () => {
  it("given a 1-star unit, when it is named, then it is its class's name", () => {
    const name = unitName("Phalanx", 1);

    expect(name).toBe("Phalanx");
  });

  it("given a 3-star unit, when it is named, then three stars follow", () => {
    const name = unitName("Phalanx", 3);

    expect(name).toBe("Phalanx ★★★");
  });
});

describe("unitDef", () => {
  it("given a 2-star Phalanx, when its combatant is made, then it has the uid, the stars and stronger stats", () => {
    const one = unitDef(library, characters, {
      uid: "u1",
      characterId: "autob-class-phalanx",
      stars: 1,
    });

    const two = unitDef(library, characters, {
      uid: "u2",
      characterId: "autob-class-phalanx",
      stars: 2,
    });

    expect(two?.id).toBe("char-u2");
    expect(two?.name).toBe("Phalanx ★★");
    expect(two!.stats.maxHp).toBeGreaterThan(one!.stats.maxHp);
  });

  it("given a character the run doesn't have, when its combatant is made, then there is none", () => {
    const def = unitDef(library, characters, {
      uid: "u1",
      characterId: "gone",
      stars: 1,
    });

    expect(def).toBeNull();
  });

  it("given a character whose class is gone, when its combatant is made, then there is none", () => {
    const def = unitDef({ ...library, archetypes: [] }, characters, {
      uid: "u1",
      characterId: "autob-class-phalanx",
      stars: 1,
    });

    expect(def).toBeNull();
  });
});

describe("autob's class skills", () => {
  it("given every class autob sells, when its skills are compiled, then each is one autob's fight casts", () => {
    const defs = characters.map((c) =>
      unitDef(library, characters, { uid: c.id, characterId: c.id, stars: 1 })!,
    );

    const uncast = defs.flatMap((def) =>
      (def.skills ?? [])
        .filter((s) => !castable(def).includes(s))
        .map((s) => `${def.name}: ${s.name}`),
    );

    expect(uncast).toEqual([]);
    expect(defs.every((def) => (def.skills ?? []).length > 0)).toBe(true);
  });
});
