import { describe, expect, it } from "vitest";
import { nextClasses } from "@jforge/rules/core";
import { jrpgLibrary } from "@jforge/content/jrpg";
import { STAT_GROWTH } from "../growth";
import {
  advance,
  advancesFor,
  canAdvance,
  classStep,
  knownSkills,
  memberDef,
  parseRun,
  roadOf,
  startRun,
  type Member,
  type Run,
} from "../run";
import { pointsLeft } from "../talents";
import { withGearTiers } from "../world";

const library = jrpgLibrary();
const [gareth, linnet, pip] = startRun(library, 1).party as [
  Member,
  Member,
  Member,
];
/** In town after map `depth`, with this party. */
const inTown = (party: Member[], depth = 1): Run => ({
  ...startRun(library, 1),
  depth,
  library: withGearTiers(library, depth),
  party,
  map: roadOf([]),
  path: [],
});
const ids = (classes: { id: string }[]) => classes.map((c) => c.id);

describe("classStep", () => {
  it.each([
    ["class-fighter", 0],
    ["class-mage", 1],
    ["class-paladin", 2],
    ["class-necromancer", 2],
    ["class-sage", 2],
    ["enemy-wolf", null],
  ])("given %s, when its step is found, then it is %s", (id, step) => {
    const found = classStep(library, id);

    expect(found).toBe(step);
  });

  it("given jrpg's content, when its secondary classes are followed, then each leads to a specialisation", () => {
    const secondary = library.archetypes.filter(
      (a) => classStep(library, a.id) === 1,
    );

    const dead = secondary.filter(
      (a) => nextClasses(library, a.id).length === 0,
    );

    expect(secondary).toHaveLength(8);
    expect(dead).toEqual([]);
  });
});

describe("advancesFor", () => {
  it.each([
    ["class-fighter", 4, []],
    ["class-fighter", 5, ["class-guard", "class-spearman", "class-warrior"]],
    ["class-spearman", 9, []],
    ["class-spearman", 10, ["class-dragoon", "class-lancer", "class-phalanx"]],
    ["class-dragoon", 100, []],
    [
      "class-enchanter",
      10,
      [
        "class-chronomancer",
        "class-cleric",
        "class-necromancer",
        "class-sage",
        "class-stormcaller",
      ],
    ],
    ["class-necromancer", 100, []],
  ])(
    "given a %s of level %i, when the classes ahead are listed, then they are the graph's",
    (archetypeId, level, expected) => {
      const member = { ...gareth, archetypeId, level };

      const ahead = advancesFor(library, member);

      expect(ids(ahead).sort()).toEqual(expected);
    },
  );

  it("given one member of the level and one not, when the town asks who can advance, then it is the first", () => {
    const run = inTown([{ ...gareth, level: 5 }, linnet]);

    const who = canAdvance(run);

    expect(who.map((c) => c.name)).toEqual(["Gareth"]);
  });
});

describe("advance", () => {
  const fighter = {
    ...gareth,
    level: 5,
    xp: 40,
    skills: ["brace"],
    talents: { "power-strike": 4, brace: 2 },
  };

  it("given a Fighter at level 5, when they become a Guard, then they keep name, level and experience and know the Guard's first two skills, with every point to spend again", () => {
    const run = inTown([fighter, linnet]);

    const after = advance(run, fighter.id, "class-guard");

    const [guard, other] = after.party;
    expect(guard).toMatchObject({
      name: "Gareth",
      archetypeId: "class-guard",
      level: 5,
      xp: 40,
      past: [{ classId: "class-fighter", level: 5 }],
    });
    expect(ids(knownSkills(library, guard!))).toEqual([
      "heavy-blow",
      "iron-stance",
    ]);
    expect(pointsLeft(guard!)).toBe(4);
    expect(other).toBe(linnet);
  });

  it.each([
    ["on the road", { ...inTown([fighter]), map: startRun(library, 1).map }],
    ["a level short", inTown([{ ...fighter, level: 4 }])],
  ])(
    "given a member %s, when they try to advance, then nothing changes",
    (_, run) => {
      const after = advance(run, fighter.id, "class-guard");

      expect(after).toBe(run);
    },
  );

  it.each(["class-mage", "class-paladin", "class-fighter"])(
    "given a Fighter, when they try to become a %s, which no link leads to, then nothing changes",
    (classId) => {
      const run = inTown([fighter]);

      const after = advance(run, fighter.id, classId);

      expect(after).toBe(run);
    },
  );

  it("given gear the new class can and can't use, when the member advances, then they keep the first, bag the second and get a basic weapon of the map's tier", () => {
    const scout = {
      ...linnet,
      level: 5,
      gear: { weapon: "weapon-sword+1", ring1: "accessory-ring+1" },
    };
    const run = inTown([scout], 2);

    const after = advance(run, scout.id, "class-archer");

    const { gear } = after.party[0]!;
    expect(gear.ring1).toBe("accessory-ring+1");
    expect(gear.weapon).toBe("weapon-archer+1");
    expect(after.bag).toEqual(["weapon-sword+1"]);
  });

  it("given a focus in the off hand, when a Scholar becomes a Healer, who can't use one, then no off hand is left and nothing is lost", () => {
    const focus = library.gear.find((g) => g.category === "focus")!.id;
    const wand = library.gear.find((g) => g.category === "wand")!.id;
    const scholar = {
      ...pip,
      level: 5,
      gear: { weapon: wand, offHand: focus },
    };
    const run = inTown([scholar]);

    const after = advance(run, scholar.id, "class-healer");

    expect(after.party[0]!.gear.offHand).toBeUndefined();
    expect(after.party[0]!.gear.weapon).toBeDefined();
    expect([...after.bag].sort()).toEqual([focus, wand].sort());
  });

  it("given a Fighter turned Guard at level 5, when their stats are taken at level 8, then four levels grew as a Fighter and three as a Guard", () => {
    const bare = { ...fighter, gear: {} };
    const run = advance(inTown([bare]), bare.id, "class-guard");
    const guard = { ...run.party[0]!, gear: {}, level: 8 };

    const { maxHp } = memberDef(library, guard)!.stats;

    const type = library.archetypes.find((a) => a.id === "class-guard")!;
    const grown =
      type.baseStats.maxHp +
      4 * STAT_GROWTH["class-fighter"]!.maxHp +
      3 * STAT_GROWTH["class-guard"]!.maxHp;
    expect(maxHp).toBe(Math.round(grown));
  });

  it("given a class of the past that no longer exists, when stats are taken, then its levels add nothing", () => {
    const past = [{ classId: "class-gone", level: 5 }];
    const guard = { ...fighter, archetypeId: "class-guard", gear: {}, past };

    const { maxHp } = memberDef(library, guard)!.stats;

    expect(maxHp).toBe(130);
  });

  it("given a member who has advanced, when the run is saved and read, then their past is kept, but a broken one is refused", () => {
    const run = advance(inTown([fighter]), fighter.id, "class-guard");
    const broken = { ...run.party[0]!, past: [{ classId: "class-fighter" }] };

    const back = parseRun(JSON.stringify(run));
    const refused = parseRun(JSON.stringify({ ...run, party: [broken] }));

    expect(back?.party).toEqual(run.party);
    expect(refused).toBeNull();
  });
});
