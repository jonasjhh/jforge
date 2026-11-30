import { describe, expect, it } from "vitest";
import * as content from "../starter";
import {
  ARMOUR_CLASSES,
  blankCharacter,
  canUse,
  emptyLibrary,
  parseLibrary,
} from "@jforge/rules/core";
import {
  BASIC_ARMOUR,
  STARTER_SUMMONS,
  STARTER_HEROES,
  CLASS_HEROES,
  STARTER_PROFICIENCIES,
  basicGear,
  basicWeapon,
  classFromStarter,
  starterClassId,
  starterClasses,
  starterHeroId,
  starterWeaponId,
  starterKit,
  withClassHeroes,
  withStarterClasses,
  starterSummonId,
} from "../classes";
import { catalogue as starterLibrary } from "..";
import { designedLibrary } from "./designed";

const { fighter, healer, mage, playerTypes } = content;

const playerIds = playerTypes.map((def) => [def.id, def] as const);

describe("classFromStarter", () => {
  it.each(playerIds)(
    "given the starter %s, when it is made a class, then it has its starter stats",
    (_, def) => {
      const type = classFromStarter(def);

      expect(type.baseStats).toEqual(def.stats);
    },
  );

  it("given the starter healer, when it is made a class, then it keeps the weapon, row, icon and skills", () => {
    const type = classFromStarter(healer);

    expect(type).toMatchObject({
      id: "class-healer",
      name: "Healer",
      kind: "class",
      portrait: "healer",
      preferredRow: healer.preferredRow,
      weapon: healer.weapon,
    });
    expect(type.skills).toEqual(healer.skills!.map((s) => s.id));
  });
});

describe("withStarterClasses", () => {
  it("given an empty library, when the starter classes are added, then each class and creature is there", () => {
    const library = withStarterClasses(emptyLibrary());

    expect(library.archetypes.map((a) => a.id)).toEqual([
      ...playerTypes.map((def) => starterClassId(def.id)),
      ...STARTER_SUMMONS.map((def) => starterSummonId(def.id)),
    ]);
  });

  it("given an empty library, when the starter classes are added, then each skill they learn is there once", () => {
    const library = withStarterClasses(emptyLibrary());

    const skills = new Set(library.skills.map((s) => s.id));
    expect(skills.size).toBe(library.skills.length);
    for (const type of starterClasses()) {
      expect(type.skills.every((id) => skills.has(id))).toBe(true);
    }
  });

  it("given a library with a renamed starter class, when the starter classes are added, then the renamed one is kept", () => {
    const renamed = { ...classFromStarter(fighter), name: "Sellsword" };

    const library = withStarterClasses({
      ...emptyLibrary(),
      archetypes: [renamed],
    });

    expect(library.archetypes[0]).toBe(renamed);
    expect(library.archetypes).toHaveLength(
      playerTypes.length + STARTER_SUMMONS.length,
    );
  });

  it("given a library that has the starter classes, when they are added again, then it is unchanged", () => {
    const library = withStarterClasses(emptyLibrary());

    const again = withStarterClasses(library);

    expect(again).toBe(library);
  });

  it("given a designed class with no skills, when the starter classes are added, then its skills are left alone", () => {
    const designed = {
      ...classFromStarter(fighter),
      id: "sellsword",
      skills: [],
    };

    const library = withStarterClasses({
      ...emptyLibrary(),
      archetypes: [designed],
    });

    expect(library.archetypes.find((a) => a.id === "sellsword")).toBe(designed);
  });

  it("given the starter library, when the starter classes are added, then it already has them", () => {
    const starter = starterLibrary();

    const library = withStarterClasses(starter);

    expect(library).toBe(starter);
  });

  it("given the starter library, when it is saved and parsed, then it reads back unchanged", () => {
    const starter = starterLibrary();

    const back = parseLibrary(JSON.stringify(starter));

    expect(back).toEqual(starter);
  });
});

describe("basic gear", () => {
  it("given the fighter, when its basic weapon is made, then it is the fighter's own weapon adding to attack", () => {
    const sword = basicWeapon(classFromStarter(fighter))!;

    expect(sword).toMatchObject({
      id: starterWeaponId("fighter"),
      name: `Fighter's ${fighter.weapon.name}`,
      slot: "weapon",
      bonuses: [{ stat: "attack", op: "add" }],
    });
    expect(sword.weapon).toMatchObject({
      kind: fighter.weapon.kind,
      columns: fighter.weapon.columns,
      depth: fighter.weapon.depth,
      damageType: fighter.weapon.damageType,
    });
  });

  it("given the mage, when its basic weapon is made, then it adds to magic, its best stat", () => {
    const staff = basicWeapon(classFromStarter(mage))!;

    expect(staff.bonuses[0]!.stat).toBe("magic");
  });

  it.each(basicGear().map((gear) => [gear.name, gear] as const))(
    "given the basic %s, when its bonuses are looked at, then none makes a stat worse",
    (_, gear) => {
      const bonuses = gear.bonuses;

      expect(bonuses.every((b) => b.op === "add" && b.value > 0)).toBe(true);
    },
  );
});

describe("starterKit", () => {
  const library = withStarterClasses(emptyLibrary());
  const type = (id: string) =>
    library.archetypes.find((a) => a.id === starterClassId(id))!;

  it("given a bare fighter, when it gets its starter kit, then it wears its own weapon and mail", () => {
    const bare = blankCharacter("a", type("fighter"));

    const kitted = starterKit(library, bare);

    expect(kitted.gear).toEqual({
      weapon: starterWeaponId("fighter"),
      body: "armour-travellers-mail",
    });
  });

  it("given a bare mage, when it gets its starter kit, then it wears a robe", () => {
    const bare = blankCharacter("b", type("mage"));

    const kitted = starterKit(library, bare);

    expect(kitted.gear.body).toBe("armour-travellers-robe");
  });

  it("given a fighter already wearing armour, when it gets its starter kit, then the armour is kept", () => {
    const worn = {
      ...blankCharacter("a", type("fighter")),
      gear: { body: "x" },
    };

    const kitted = starterKit(library, worn);

    expect(kitted.gear.body).toBe("x");
  });

  it("given a library with no gear, when a fighter gets its starter kit, then it wears nothing", () => {
    const bare = { ...library, gear: [] };

    const kitted = starterKit(bare, blankCharacter("b", type("fighter")));

    expect(kitted.gear).toEqual({});
  });

  it("given a designed class, when one of its characters gets a starter kit, then it gets armour only", () => {
    const starter = designedLibrary();
    const sage = starter.archetypes.find((a) => a.id === "type-scholar")!;

    const kitted = starterKit(starter, blankCharacter("c", sage));

    expect(kitted.gear).toEqual({ body: "armour-travellers-robe" });
  });
});

describe("starter heroes", () => {
  it("given an empty library, when the starter classes are added, then there is one hero per class", () => {
    const library = withStarterClasses(emptyLibrary());

    expect(library.characters.map((c) => c.name)).toEqual(
      playerTypes.flatMap((def) => STARTER_HEROES[def.id] ?? []),
    );
  });

  it("given an empty library, when the starter classes are added, then each hero wears a weapon and armour, and the basic armour is added", () => {
    const library = withStarterClasses(emptyLibrary());

    for (const hero of library.characters) {
      expect(hero.gear.weapon).toBeDefined();
      expect(hero.gear.body).toBeDefined();
    }
    expect(library.gear.slice(-BASIC_ARMOUR.length)).toEqual(BASIC_ARMOUR);
  });

  it("given a hero whose gear was taken off, when the starter classes are added, then the edit is kept", () => {
    const library = withStarterClasses(emptyLibrary());
    const edited = {
      ...library,
      characters: library.characters.map((c) =>
        c.id === starterHeroId("fighter") ? { ...c, gear: {} } : c,
      ),
    };

    const again = withStarterClasses(edited);

    expect(again).toBe(edited);
  });
});

describe("starter proficiencies", () => {
  it.each(playerIds)(
    "given the starter %s, when its class and hero are added, then it can use its own weapon and wears it with armour",
    (id) => {
      const library = withStarterClasses(emptyLibrary());

      const type = library.archetypes.find((a) => a.id === starterClassId(id))!;
      const hero = library.characters.find((c) => c.id === starterHeroId(id))!;

      expect(type.proficiencies).toEqual(STARTER_PROFICIENCIES[id]);
      expect(canUse(type, basicWeapon(type)!)).toBe(true);
      expect(hero.gear.weapon).toBe(starterWeaponId(id));
      expect(hero.gear.body).toBeDefined();
    },
  );

  it("given an archer, who wears up to leather, when its hero is added, then it wears the jerkin", () => {
    const library = withStarterClasses(emptyLibrary());

    const archer = library.characters.find(
      (c) => c.id === starterHeroId("archer"),
    )!;

    expect(archer.gear.body).toBe("armour-travellers-jerkin");
  });
});

describe("third-level heroes", () => {
  it("given the catalogue, when its heroes are listed, then each class in CLASS_HEROES has its named hero in basic armour", () => {
    const library = starterLibrary();

    const heroes = Object.entries(CLASS_HEROES).map(([classId, name]) =>
      library.characters.find(
        (c) => c.archetypeId === classId && c.name === name,
      ),
    );

    for (const hero of heroes) {
      expect(hero?.id).toMatch(/^hero-/);
      expect(hero?.gear.body).toMatch(/^armour-travellers-/);
    }
  });

  it("given the Frostguard, who wears up to plate, when its hero is kitted, then it wears the Traveller's Mail", () => {
    const library = starterLibrary();

    const hero = library.characters.find((c) => c.id === "hero-frostguard");

    expect(hero?.gear.body).toBe("armour-travellers-mail");
  });

  it("given a library without a hero's class, when the class heroes are added, then that hero is left out", () => {
    const library = withStarterClasses(emptyLibrary());

    const added = withClassHeroes(library);

    expect(added).toBe(library);
  });
});

describe("armour classes", () => {
  const library = starterLibrary();
  const heaviest = (classId: string) =>
    library.archetypes
      .find((a) => a.id === classId)
      ?.proficiencies?.filter((c) =>
        (ARMOUR_CLASSES as readonly string[]).includes(c),
      );

  it.each([
    ["plate", ["paladin", "warrior", "frostguard", "fighter"]],
    ["plate", ["eldritch-knight"]],
    ["mail", ["lancer", "spearman", "phalanx", "dragoon"]],
    ["leather", ["archer", "rogue", "healer", "warlock", "geomancer"]],
    ["leather", ["berserker", "monk", "assassin", "ranger", "spellblade"]],
    ["leather", ["druid", "thief", "scout", "duelist", "hunter"]],
    ["leather", ["squire"]],
    ["cloth", ["mage", "chronomancer", "sage", "cleric", "apprentice"]],
    ["cloth", ["elementalist", "necromancer", "stormcaller", "enchanter"]],
    ["cloth", ["summoner"]],
  ] as const)(
    "given the catalogue, when the classes' armour is checked, then each of these wears up to %s: %s",
    (armour, classes) => {
      const worn = classes.map((id) => heaviest(`class-${id}`));

      expect(worn).toEqual(classes.map(() => [armour]));
    },
  );

  it("given the catalogue, when every class's armour is checked, then each names one armour class", () => {
    const classes = library.archetypes.filter((a) => a.kind === "class");

    const without = classes.filter((a) => heaviest(a.id)?.length !== 1);

    expect(without.map((a) => a.id)).toEqual([]);
  });
});
