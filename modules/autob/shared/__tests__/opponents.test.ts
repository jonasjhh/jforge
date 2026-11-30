import { describe, expect, it } from "vitest";
import { autobLibrary } from "@jforge/content/autob";
import { BOARD_COLUMNS, BOARD_ROWS } from "../hex";
import {
  BASE_BUDGET,
  ROUNDS,
  ROUNDS_PER_STAGE,
  houseLevel,
  roundBudget,
  roundTeam,
  stageOf,
  teamUnits,
} from "../opponents";
import { randomFrom } from "../random";
import { POOL_COPIES } from "../shop";
import {
  autobCharacters,
  copiesIn,
  costTiers,
  strengthOf,
  type OwnedUnit,
} from "../units";

const library = autobLibrary();
const characters = autobCharacters(library);
const tiers = costTiers(characters);

/** A team's encounter strength: the gold cost of its units. */
const teamStrength = (units: OwnedUnit[]) =>
  units.reduce(
    (sum, u) => sum + strengthOf(tiers[u.characterId] ?? 1, u.stars),
    0,
  );

describe("stageOf", () => {
  it.each([
    [1, 1],
    [ROUNDS_PER_STAGE, 1],
    [ROUNDS_PER_STAGE + 1, 2],
    [ROUNDS, ROUNDS / ROUNDS_PER_STAGE],
  ])(
    "given round %i, when its stage is asked, then it is %i",
    (round, stage) => {
      const result = stageOf(round);

      expect(result).toBe(stage);
    },
  );
});

describe("roundBudget", () => {
  it("given the first round, when its budget is asked, then it is the base budget", () => {
    const budget = roundBudget(1);

    expect(budget).toBe(BASE_BUDGET);
  });

  it("given every round, when the budgets are asked, then each is more than the one before", () => {
    const budgets = Array.from({ length: ROUNDS }, (_, i) =>
      roundBudget(i + 1),
    );

    expect(budgets.every((b, i) => i === 0 || b > budgets[i - 1]!)).toBe(true);
  });
});

describe("houseLevel", () => {
  it("given the rounds, when the house's level is asked, then it starts at 1 and never falls", () => {
    const levels = Array.from({ length: ROUNDS }, (_, i) => houseLevel(i + 1));

    expect(levels[0]).toBe(1);
    expect(levels.every((l, i) => i === 0 || l >= levels[i - 1]!)).toBe(true);
    expect(levels[ROUNDS - 1]).toBeGreaterThan(1);
  });
});

describe("teamUnits", () => {
  it.each([1, 5, 12, ROUNDS])(
    "given round %i, when the house's team is drawn, then it costs no more than the budget and fits the house's level",
    (round) => {
      const team = teamUnits(tiers, round, randomFrom(round));

      expect(team.length).toBeGreaterThan(0);
      expect(team.length).toBeLessThanOrEqual(houseLevel(round));
      expect(teamStrength(team)).toBeLessThanOrEqual(roundBudget(round));
    },
  );

  it("given the first round, when the house's team is drawn, then it is one unit at 1 star", () => {
    const team = teamUnits(tiers, 1, randomFrom(1));

    expect(team.map((u) => u.stars)).toEqual([1]);
  });

  it("given the last round, when the house's team is drawn, then some of its units have stars", () => {
    const team = teamUnits(tiers, ROUNDS, randomFrom(3));

    expect(team.some((u) => u.stars > 1)).toBe(true);
  });

  it("given a round, when the house's team is drawn, then it is made of the characters the shop sells", () => {
    const ids = new Set(characters.map((c) => c.id));

    const team = teamUnits(tiers, 20, randomFrom(4));

    expect(team.every((u) => ids.has(u.characterId))).toBe(true);
  });
});

describe("roundTeam", () => {
  it("given a round and seed, when the team is drawn twice, then it is the same team", () => {
    const first = roundTeam(library, characters, tiers, 7, 99);

    const second = roundTeam(library, characters, tiers, 7, 99);

    expect(second).toEqual(first);
  });

  it("given the last round, when the team is drawn, then each unit stands in its own hex on the board", () => {
    const team = roundTeam(library, characters, tiers, ROUNDS, 5);

    const cells = new Set(
      team.map((o) => `${o.position.col},${o.position.row}`),
    );
    expect(cells.size).toBe(team.length);
    expect(
      team.every(
        (o) => o.position.col < BOARD_COLUMNS && o.position.row < BOARD_ROWS,
      ),
    ).toBe(true);
  });

  it("given a team's units, when they are drawn, then each has its own id and keeps its portrait", () => {
    const team = roundTeam(library, characters, tiers, 10, 1);

    const ids = new Set(team.map((o) => o.def.id));
    expect(ids.size).toBe(team.length);
    expect(team.every((o) => o.def.portrait)).toBe(true);
  });
});

describe("teamUnits, one class at a time", () => {
  const phalanx = "autob-class-phalanx";
  /** Draws the same middling roll every time. */
  const even = () => 0.5;

  it("given a class costing the whole first budget, when the team is drawn, then it is that one unit", () => {
    const team = teamUnits({ [phalanx]: BASE_BUDGET }, 1, even);

    expect(team).toEqual([{ uid: "h1", characterId: phalanx, stars: 1 }]);
  });

  it("given a class dearer than the first budget, when the team is drawn, then it is empty", () => {
    const team = teamUnits({ [phalanx]: BASE_BUDGET + 1 }, 1, even);

    expect(team).toEqual([]);
  });

  it("given nothing to draw, when the team is drawn, then it is empty", () => {
    const team = teamUnits({}, ROUNDS, even);

    expect(team).toEqual([]);
  });

  it("given one class of 1 gold, when the last round's team is drawn, then it fills the level, numbered in turn, and uses every copy the pool has", () => {
    const tiers = { [phalanx]: 1 };

    const team = teamUnits(tiers, ROUNDS, even);

    expect(team.map((u) => u.uid)).toEqual(
      Array.from({ length: houseLevel(ROUNDS) }, (_, i) => `h${i + 1}`),
    );
    expect(team.reduce((sum, u) => sum + copiesIn(u.stars), 0)).toBe(
      POOL_COPIES[0],
    );
    expect(team.map((u) => u.stars)).toEqual([1, 1, 2, 3, 2, 1]);
  });

  it.each([
    [3, 10, [1, 2, 2, 1]],
    [2, 20, [1, 1, 3, 2, 1]],
  ])(
    "given one class of %i gold, when round %i's team is drawn with even rolls, then its stars are %j",
    (cost, round, stars) => {
      const team = teamUnits({ [phalanx]: cost }, round, even);

      expect(team.map((u) => u.stars)).toEqual(stars);
    },
  );

  it("given rolls that pick the last unit to raise, when the team is drawn, then the stars go to the later units", () => {
    const team = teamUnits({ [phalanx]: 3 }, 10, () => 0.99);

    expect(team.map((u) => u.stars)).toEqual([1, 1, 2, 2]);
  });
});

describe("roundTeam, where units stand", () => {
  it.each([3, 11, 29])(
    "given the last round and seed %i, when the team is drawn, then each unit stands in its own row",
    (seed) => {
      const team = roundTeam(library, characters, tiers, ROUNDS, seed);

      expect(team.map((o) => o.position.row)).toEqual(
        team.map((o) => o.def.preferredRow),
      );
    },
  );

  it("given an archer, a ranged class of the middle row, when the house fields it, then it stands in its own row, not the back", () => {
    const archer = "autob-class-archer";

    const team = roundTeam(library, characters, { [archer]: 1 }, 1, 1);

    expect(team.map((o) => o.position.row)).toEqual([1]);
  });

  it("given one class filling a row, when the team is drawn, then no two units share a hex", () => {
    const team = roundTeam(
      library,
      characters,
      { "autob-class-phalanx": 1 },
      ROUNDS,
      2,
    );

    const cells = new Set(team.map((o) => o.position.col));
    expect(cells.size).toBe(houseLevel(ROUNDS));
  });

  it("given ten seeds, when the first round's team is drawn, then its unit does not always stand in the same column", () => {
    const columns = new Set(
      Array.from(
        { length: 10 },
        (_, seed) =>
          roundTeam(library, characters, tiers, 1, seed)[0]!.position.col,
      ),
    );

    expect(columns.size).toBeGreaterThan(1);
  });

  it("given characters the library cannot make, when the team is drawn, then they are left out", () => {
    const team = roundTeam(library, [], tiers, ROUNDS, 1);

    expect(team).toEqual([]);
  });
});
