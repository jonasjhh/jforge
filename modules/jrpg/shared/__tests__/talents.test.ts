import { describe, expect, it } from "vitest";
import { jrpgLibrary } from "@jforge/content/jrpg";
import {
  TALENT_TREES,
  canSpend,
  canSpendOn,
  lockedBy,
  pointsLeft,
  skillLevels,
  treeSkills,
} from "../talents";

const library = jrpgLibrary();
const classes = library.archetypes.filter((a) => a.kind === "class");
const enchanter = (level: number, talents?: Record<string, number>) => ({
  archetypeId: "class-enchanter",
  level,
  ...(talents ? { talents } : {}),
});
const START = { "summon-magic-blade": 1, "reinforce-armour": 1 };
const TREE = TALENT_TREES["class-enchanter"]!;

describe("TALENT_TREES", () => {
  // A class that gains a skill fails here until it has a place in the tree.
  it.each(classes.map((a) => [a.name, a] as const))(
    "given the %s, when its tree is read, then it holds exactly the class's skills and starts with two",
    (_, type) => {
      const tree = TALENT_TREES[type.id];

      expect(tree).toBeDefined();
      expect(treeSkills(tree!).sort()).toEqual([...type.skills].sort());
      expect(new Set(tree!.start).size).toBe(2);
    },
  );
});

describe("skillLevels and pointsLeft", () => {
  it("given a member who has spent nothing, when their skills are read, then they know the first two at level 1", () => {
    const levels = skillLevels(enchanter(4));

    expect(levels).toEqual(START);
  });

  it.each([
    [1, undefined, 0],
    [4, undefined, 3],
    [4, { ...START, "reinforce-armour": 2, "mirror-image": 1 }, 1],
  ])(
    "given level %i and talents %j, when the points are counted, then %i are left",
    (level, talents, left) => {
      const points = pointsLeft(enchanter(level, talents));

      expect(points).toBe(left);
    },
  );

  it("given a class with no tree, when it is asked, then it has no skill levels and no points", () => {
    const stranger = { archetypeId: "class-made-up", level: 9 };

    const read = [
      skillLevels(stranger),
      pointsLeft(stranger),
      canSpend(library, stranger),
      canSpendOn(library, stranger, "cleave"),
    ];

    expect(read).toEqual([null, 0, false, false]);
  });
});

describe("lockedBy", () => {
  it.each([
    ["the one above at level 1", START, "mirror-image", "above"],
    [
      "the one above at level 2",
      { ...START, "reinforce-armour": 2 },
      "mirror-image",
      null,
    ],
    ["both first skills at level 1", START, "enfeeble", "start"],
    [
      "one first skill at level 2",
      { ...START, "summon-magic-blade": 2 },
      "enfeeble",
      null,
    ],
  ])(
    "given %s, when the lock on the next skill is read, then it is as expected",
    (_, levels, skillId, expected) => {
      const lock = lockedBy(TREE, levels, skillId);

      expect(lock?.kind ?? null).toBe(expected);
    },
  );

  it("given one branch and then two unlocked to the end, when the final skill's lock is read, then only the second opens it", () => {
    const one = {
      "summon-magic-blade": 2,
      "arcane-edge": 2,
      "true-flight": 1,
      "reinforce-armour": 2,
      "mirror-image": 2,
    };
    const two = { ...one, "soul-link": 1 };

    const locks = [one, two].map((l) => lockedBy(TREE, l, "prolong"));

    expect(locks).toEqual([{ kind: "final" }, null]);
  });
});

describe("canSpendOn", () => {
  it.each([
    ["no points", 1, undefined, "reinforce-armour", false],
    ["a point and a known skill", 2, undefined, "reinforce-armour", true],
    ["a point and a locked skill", 2, undefined, "mirror-image", false],
    ["a point and another class's skill", 2, undefined, "cleave", false],
    [
      "a point and a skill at its highest level",
      40,
      { ...START, "reinforce-armour": 10 },
      "reinforce-armour",
      false,
    ],
  ])(
    "given %s, when spending on it is tried, then the answer is right",
    (_, level, talents, skillId, expected) => {
      const can = canSpendOn(library, enchanter(level, talents), skillId);

      expect(can).toBe(expected);
    },
  );

  it("given a Fighter with both skills at their highest, when points come in, then there is nothing to spend them on", () => {
    const done = {
      archetypeId: "class-fighter",
      level: 30,
      talents: { "power-strike": 10, brace: 10 },
    };

    const can = canSpend(library, done);

    expect(can).toBe(false);
  });
});
