import { describe, expect, it } from "vitest";
import type { TournamentEvent } from "../events";
import { summarise } from "../overview";

const start: TournamentEvent[] = [
  { type: "register", name: "Kari" },
  { type: "register", name: "Ola" },
  { type: "start" },
];
const round: TournamentEvent[] = [
  { type: "challenger", playerId: "p1" },
  { type: "opponent", playerId: "p2" },
  {
    type: "duel",
    challenger: { distance: 5, hit: true },
    opponent: { distance: 5, hit: false },
  },
  { type: "gamble", choice: "bank", hit: false },
];

describe("summarise", () => {
  it.each([
    ["in registration", start.slice(0, 2), "registration", 1, null],
    ["in round 2", [...start, ...round], "playing", 2, null],
    ["over", [...start, ...Array(6).fill(round).flat()], "finished", 6, "Kari"],
  ])(
    "given a tournament %s, when summed up, then it says so",
    (_, events, status, at, winner) => {
      const result = summarise({ revision: 1, events }, 5);

      expect(result).toEqual({
        status,
        round: at,
        players: ["Kari", "Ola"],
        winner,
        changed: 5,
      });
    },
  );

  it("given events the rules no longer allow, when summed up, then it has no status", () => {
    const result = summarise(
      { revision: 1, events: [{ type: "start" }] },
      null,
    );

    expect(result.status).toBeNull();
  });
});
