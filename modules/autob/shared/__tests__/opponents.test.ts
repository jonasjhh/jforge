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
import {
  autobCharacters,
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
