import { describe, expect, it } from "vitest";
import { parseEvent } from "../events";
import { parseCode } from "../messages";

const putt = { distance: 5, hit: true };

describe("parseEvent", () => {
  it.each([
    { type: "register", name: "Kari" },
    { type: "withdraw", playerId: "p1" },
    { type: "start" },
    { type: "challenger", playerId: "p1" },
    { type: "opponent", playerId: "p1" },
    { type: "duel", challenger: putt, opponent: putt },
    { type: "gamble", choice: "bank", hit: false },
    { type: "gamble", choice: "gamble", hit: true },
    { type: "gamble", choice: "jackpot", hit: true },
    { type: "suddenDeath", hits: ["p1"] },
  ])(
    "given %j with a field too many, when parsed, then only its own are kept",
    (event) => {
      const result = parseEvent({ ...event, extra: 1 });

      expect(result).toEqual(event);
    },
  );

  it.each([
    null,
    "start",
    { type: "cheat" },
    { type: "register", name: 1 },
    { type: "opponent" },
    { type: "duel", challenger: putt },
    { type: "duel", challenger: putt, opponent: { distance: "5", hit: true } },
    { type: "duel", challenger: { distance: 5 }, opponent: putt },
    { type: "gamble", choice: "bank" },
    { type: "gamble", choice: "double", hit: true },
    { type: "suddenDeath", hits: "p1" },
    { type: "suddenDeath", hits: [1] },
  ])("given %j, when parsed, then it is no event", (value) => {
    const result = parseEvent(value);

    expect(result).toBeNull();
  });
});

describe("parseCode", () => {
  it.each([
    [" abc23 ", "ABC23"],
    ["ABC2", null],
    ["ABC234", null],
    ["ABC10", null],
  ])("given %j, when parsed, then it is %j", (raw, expected) => {
    const result = parseCode(raw);

    expect(result).toBe(expected);
  });
});
