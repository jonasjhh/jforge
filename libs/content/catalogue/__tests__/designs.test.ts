import { describe, expect, it } from "vitest";
import { nextClasses } from "@jforge/rules/core";
import { parseLibrary } from "@jforge/rules/core";
import { catalogue as starterLibrary } from "..";
import { designs } from "../designs";
import { STARTER_SUMMONS } from "../classes";
import { playerTypes } from "../starter";

const names = (ids: { name: string }[]) => ids.map((a) => a.name).sort();

describe("starterLibrary's class graph", () => {
  it.each([
    ["class-fighter", ["Guard", "Spearman", "Warrior"]],
    ["class-scout", ["Archer", "Duelist"]],
    ["class-scholar", ["Enchanter", "Healer", "Mage", "Summoner"]],
  ])(
    "given the starter library, when %s's next classes are asked, then they are %j",
    (base, expected) => {
      const library = starterLibrary();

      const next = nextClasses(library, base);

      expect(names(next)).toEqual(expected);
    },
  );

  it.each([
    ["class-guard", ["Berserker", "Druid", "Frostguard", "Monk", "Paladin"]],
    ["class-spearman", ["Dragoon", "Lancer", "Phalanx"]],
    ["class-archer", ["Hunter", "Ranger"]],
    [
      "class-duelist",
      ["Assassin", "Dragoon", "Monk", "Rogue", "Spellblade", "Thief"],
    ],
    [
      "class-mage",
      [
        "Chronomancer",
        "Eldritch Knight",
        "Elementalist",
        "Frostguard",
        "Geomancer",
        "Spellblade",
        "Stormcaller",
        "Warlock",
      ],
    ],
    [
      "class-enchanter",
      ["Chronomancer", "Cleric", "Necromancer", "Sage", "Stormcaller"],
    ],
    ["class-summoner", ["Geomancer", "Necromancer", "Warlock"]],
  ])(
    "given the starter library, when the tier-1 %s's next classes are asked, then they are %j",
    (from, expected) => {
      const library = starterLibrary();

      const next = nextClasses(library, from);

      expect(names(next)).toEqual(expected);
    },
  );

  it.each([
    ["class-fighter", ["power-strike", "brace"]],
    ["class-scout", ["throwing-knife", "focus"]],
    ["class-scholar", ["magic-missile", "mend"]],
  ])(
    "given the starter library, when the base %s is read, then it has its two skills %j",
    (id, expected) => {
      const library = starterLibrary();

      const base = library.archetypes.find((a) => a.id === id);

      expect(base?.skills).toEqual(expected);
    },
  );

  it("given the starter library, when the Dragoon is read, then it comes from the Spearman and the Duelist with its three skills", () => {
    const library = starterLibrary();

    const dragoon = library.archetypes.find((a) => a.id === "class-dragoon");

    expect(dragoon?.comesFrom).toEqual(["class-spearman", "class-duelist"]);
    expect(dragoon?.skills).toEqual(["lancet", "dragon-breath", "dragon-roar"]);
  });

  it("given the starter library, when its tier-1 classes are read, then the starter ones, the Guard, the Spearman, the Duelist, the Enchanter and the Summoner have skills", () => {
    const library = starterLibrary();

    const bases = ["class-fighter", "class-scout", "class-scholar"];
    const second = library.archetypes.filter((a) =>
      (a.comesFrom ?? []).some((id) => bases.includes(id)),
    );

    expect(second).toHaveLength(9);
    expect(names(second.filter((a) => a.skills.length > 0))).toEqual([
      "Archer",
      "Duelist",
      "Enchanter",
      "Guard",
      "Healer",
      "Mage",
      "Spearman",
      "Summoner",
      "Warrior",
    ]);
  });

  it("given the starter library, when the Guard is read, then it comes from the Fighter with its five skills", () => {
    const library = starterLibrary();

    const guard = library.archetypes.find((a) => a.id === "class-guard");

    expect(guard?.comesFrom).toEqual(["class-fighter"]);
    expect(guard?.skills).toEqual([
      "iron-stance",
      "provoke",
      "second-wind",
      "heavy-blow",
      "shield-slam",
    ]);
  });

  it("given the starter library, when the Enchanter is read, then it comes from the Scholar with its ten skills and its Magic Blade is a summon", () => {
    const library = starterLibrary();

    const enchanter = library.archetypes.find(
      (a) => a.id === "class-enchanter",
    );
    const blade = library.archetypes.find((a) => a.id === "summon-magic-blade");

    expect(enchanter?.comesFrom).toEqual(["class-scholar"]);
    expect(enchanter?.skills).toEqual([
      "summon-magic-blade",
      "reinforce-armour",
      "mirror-image",
      "unravel",
      "prolong",
      "enfeeble",
      "arcane-edge",
      "brittle-armour",
      "true-flight",
      "soul-link",
    ]);
    expect(blade?.kind).toBe("summon");
  });

  it("given the starter library, when the Summoner is read, then it comes from the Scholar and each of its skills puts in a summon", () => {
    const library = starterLibrary();

    const summoner = library.archetypes.find((a) => a.id === "class-summoner");
    const summons = library.archetypes.filter((a) =>
      ["summon-sprite", "summon-treant", "summon-dryad"].includes(a.id),
    );

    expect(summoner?.comesFrom).toEqual(["class-scholar"]);
    expect(summoner?.skills).toEqual([
      "summon-sprite",
      "summon-treant",
      "summon-dryad",
    ]);
    expect(summons.map((a) => a.kind)).toEqual(["summon", "summon", "summon"]);
  });

  it("given the starter library, when the Eldritch Knight is read, then it comes from the Warrior and the Mage with three skills of its own", () => {
    const library = starterLibrary();

    const phalanx = library.archetypes.find(
      (a) => a.id === "class-eldritch-knight",
    );

    expect(phalanx?.comesFrom).toEqual(["class-warrior", "class-mage"]);
    expect(phalanx?.skills).toEqual([
      "shadow-edge",
      "umbral-sweep",
      "blood-pact",
    ]);
    expect(
      phalanx?.skills.every((id) => library.skills.some((s) => s.id === id)),
    ).toBe(true);
  });

  it("given the starter library, when the Spellblade is read, then it comes from the Duelist and the Mage with three skills of its own", () => {
    const library = starterLibrary();

    const blade = library.archetypes.find((a) => a.id === "class-spellblade");

    expect(blade?.comesFrom).toEqual(["class-duelist", "class-mage"]);
    expect(blade?.skills).toEqual(["arc-slash", "fire-shield", "blink-strike"]);
    expect(
      blade?.skills.every((id) => library.skills.some((s) => s.id === id)),
    ).toBe(true);
  });

  it("given the starter library, when the Thief and the Hunter are read, then they are tier-2 classes from the Duelist and the Archer, with no skills yet", () => {
    const library = starterLibrary();

    const from = (id: string) => {
      const found = library.archetypes.find((a) => a.id === id);
      return [found?.comesFrom, found?.skills];
    };

    expect([from("class-thief"), from("class-hunter")]).toEqual([
      [["class-duelist"], []],
      [["class-archer"], []],
    ]);
  });

  it("given the starter library, when the Ranger is read, then it comes from the Archer and its Falcon is a flying summon", () => {
    const library = starterLibrary();

    const ranger = library.archetypes.find((a) => a.id === "class-ranger");
    const falcon = library.archetypes.find((a) => a.id === "summon-falcon");

    expect(ranger?.comesFrom).toEqual(["class-archer"]);
    expect(ranger?.skills).toEqual([
      "hunters-mark",
      "piercing-arrow",
      "release-falcon",
    ]);
    expect(falcon?.kind).toBe("summon");
    expect(falcon?.weapon.flying).toBe(true);
  });

  it("given the starter library, when the Necromancer is read, then it comes from the Summoner and the Enchanter and its Skeleton is an undead summon", () => {
    const library = starterLibrary();

    const necromancer = library.archetypes.find(
      (a) => a.id === "class-necromancer",
    );
    const skeleton = library.archetypes.find((a) => a.id === "summon-skeleton");

    expect(necromancer?.comesFrom).toEqual([
      "class-summoner",
      "class-enchanter",
    ]);
    expect(necromancer?.skills).toEqual([
      "raise-skeleton",
      "wither",
      "soul-harvest",
    ]);
    expect(skeleton?.kind).toBe("summon");
    expect(skeleton?.traits).toEqual(["undead"]);
  });

  it("given the starter library, when the Druid is read, then it comes from the Healer and the Guard with four skills", () => {
    const library = starterLibrary();

    const druid = library.archetypes.find((a) => a.id === "class-druid");

    expect(druid?.comesFrom).toEqual(["class-healer", "class-guard"]);
    expect(druid?.skills).toEqual([
      "rejuvenation",
      "thorns",
      "barkskin",
      "bear-form",
    ]);
  });

  it("given the starter library, when the Stormcaller is read, then it comes from the Mage and the Enchanter with three skills", () => {
    const library = starterLibrary();

    const stormcaller = library.archetypes.find(
      (a) => a.id === "class-stormcaller",
    );

    expect(stormcaller?.comesFrom).toEqual(["class-mage", "class-enchanter"]);
    expect(stormcaller?.skills).toEqual([
      "chain-lightning",
      "storm-cloud",
      "thunderclap",
    ]);
  });

  it("given the starter library, when the Cleric is read, then it comes from the Healer and the Enchanter with six skills", () => {
    const library = starterLibrary();

    const cleric = library.archetypes.find((a) => a.id === "class-cleric");

    expect(cleric?.comesFrom).toEqual(["class-healer", "class-enchanter"]);
    expect(cleric?.skills).toEqual([
      "ward",
      "atonement",
      "prayer",
      "grace",
      "rebirth",
      "torment",
    ]);
  });

  it("given the starter library, when it is saved and read back, then it parses", () => {
    const library = starterLibrary();

    const parsed = parseLibrary(JSON.stringify(library));

    expect(parsed).toEqual(library);
  });
});

describe("designs' skills beside the starter classes'", () => {
  it("given the designs and the starter classes, when their skills share an id, then they are the same skill, so no design replaces a starter class's skill", () => {
    const starter = new Map(
      [...playerTypes, ...STARTER_SUMMONS]
        .flatMap((d) => d.skills ?? [])
        .map((s) => [s.id, s]),
    );

    const clashes = designs().skills.filter(
      (s) =>
        starter.has(s.id) &&
        JSON.stringify(s) !== JSON.stringify(starter.get(s.id)),
    );

    expect(clashes.map((s) => s.id)).toEqual([]);
  });

  it("given the Fighter's Brace and the Scout's Focus, when they are read, then both last 300, long enough to earn back their turn", () => {
    const { skills } = starterLibrary();

    const lasting = ["brace", "focus"].map((id) => {
      const effect = skills.find((s) => s.id === id)!.effect;
      return effect.type === "modify" ? effect.modifier.duration : null;
    });

    expect(lasting).toEqual([300, 300]);
  });
});
