import { describe, expect, it } from "vitest";
import type { TournamentEvent } from "../events";
import {
  apply,
  lastPlaced,
  newTournament,
  opponentsFor,
  playerById,
  replay,
  standings,
  type Tournament,
} from "../tournament";

const bank: TournamentEvent = { type: "gamble", choice: "bank", hit: false };

function run(t: Tournament, ...events: TournamentEvent[]): Tournament {
  for (const event of events) {
    const next = apply(t, event);
    if (!next) throw new Error(`Not allowed: ${JSON.stringify(event)}`);
    t = next;
  }
  return t;
}

/** A started tournament of players p1, p2, … */
const started = (players: number) =>
  run(
    newTournament,
    ...Array.from({ length: players }, (_, i): TournamentEvent => ({
      type: "register",
      name: `Player ${i + 1}`,
    })),
    { type: "start" },
  );

/** The duel under way, won by hitting while the other misses. */
function win(t: Tournament, winnerId: string): Tournament {
  if (t.phase.name !== "duel") throw new Error("No duel");
  const byChallenger = t.phase.challengerId === winnerId;
  return run(t, {
    type: "duel",
    challenger: { distance: 5, hit: byChallenger },
    opponent: { distance: 5, hit: !byChallenger },
  });
}

/** A duel from the pick of the opponent, up to the loser's choice. */
const duel = (t: Tournament, opponentId: string, winnerId: string) =>
  win(run(t, { type: "opponent", playerId: opponentId }), winnerId);

/** A whole round where one player beats all the others, who all bank. */
function sweep(t: Tournament, winnerId: string): Tournament {
  t = run(t, { type: "challenger", playerId: winnerId });
  for (const { id } of opponentsFor(t, winnerId)) {
    t = run(duel(t, id, winnerId), bank);
  }
  return t;
}

const total = (t: Tournament, id: string) => playerById(t, id)!.total;

describe("registration", () => {
  it("given a name with spaces around it, when registered, then the player is added with it tidied", () => {
    const t = run(newTournament, { type: "register", name: "  Kari " });

    expect(t.players.map((p) => p.name)).toEqual(["Kari"]);
  });

  it.each(["", "   ", "kari", "x".repeat(31)])(
    "given Kari is registered, when %j is registered, then it is refused",
    (name) => {
      const t = run(newTournament, { type: "register", name: "Kari" });

      const next = apply(t, { type: "register", name });

      expect(next).toBeNull();
    },
  );

  it("given a player withdrew, when another registers, then the id is not used again", () => {
    const t = run(
      newTournament,
      { type: "register", name: "Kari" },
      { type: "withdraw", playerId: "p1" },
      { type: "register", name: "Ola" },
    );

    expect(t.players.map((p) => p.id)).toEqual(["p2"]);
  });

  it("given one player, when the tournament is started, then it is refused", () => {
    const t = run(newTournament, { type: "register", name: "Kari" });

    const next = apply(t, { type: "start" });

    expect(next).toBeNull();
  });
});

describe("a round", () => {
  it("given seven players, when one wins every duel, then the losers get 1 to 6 points and the winner 7", () => {
    const t = sweep(started(7), "p1");

    expect(t.players.map((p) => p.total)).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect(t.round).toBe(2);
  });

  it("given a duel is lost by the challenger, when play goes on, then the winner is the next challenger", () => {
    let t = run(started(3), { type: "challenger", playerId: "p1" });

    t = run(duel(t, "p2", "p2"), bank);

    expect(t.phase).toEqual({ name: "opponent", challengerId: "p2" });
    expect(opponentsFor(t, "p2").map((p) => p.id)).toEqual(["p3"]);
  });

  it("given the first round, when it starts, then nobody has a handicap", () => {
    const t = started(4);

    expect(t.players.map((p) => p.handicap)).toEqual([0, 0, 0, 0]);
  });

  it("given a round is over, when the next starts, then handicaps follow the standings and hold during it", () => {
    let t = sweep(started(3), "p1");
    const before = t.players.map((p) => p.handicap);

    t = run(t, { type: "challenger", playerId: "p2" });
    t = run(duel(t, "p1", "p2"), bank);

    expect(before).toEqual([-1, 0, -0.5]);
    expect(t.players.map((p) => p.handicap)).toEqual(before);
  });

  it("given several with the fewest points, when asked who decides, then it is all of them", () => {
    const t = started(3);

    expect(lastPlaced(t)).toHaveLength(3);
    expect(lastPlaced(sweep(t, "p1")).map((p) => p.id)).toEqual(["p2"]);
  });

  it.each([2.9, 10.1, NaN])(
    "given a distance of %d m, when either putts from it, then the duel is refused",
    (distance) => {
      const t = run(
        started(2),
        { type: "challenger", playerId: "p1" },
        { type: "opponent", playerId: "p2" },
      );
      const bad = { distance, hit: true };
      const good = { distance: 5, hit: true };

      const results = [
        apply(t, { type: "duel", challenger: bad, opponent: good }),
        apply(t, { type: "duel", challenger: good, opponent: bad }),
      ];

      expect(results).toEqual([null, null]);
    },
  );
});

describe("gambling", () => {
  /** p2 has lost the first duel and p3 the second: 2 points at stake. */
  const atStake = () => {
    const t = run(started(4), { type: "challenger", playerId: "p1" });
    const first = run(duel(t, "p2", "p1"), {
      type: "gamble",
      choice: "gamble",
      hit: false,
    });
    return duel(first, "p3", "p1");
  };

  it("given a missed gamble, when the points are lost, then they go into the jackpot", () => {
    const t = atStake();

    expect(total(t, "p2")).toBe(0);
    expect(t.jackpot).toBe(1);
  });

  it("given a gamble, when it hits, then the round points double and the jackpot stands", () => {
    const t = run(atStake(), { type: "gamble", choice: "gamble", hit: true });

    expect(total(t, "p3")).toBe(4);
    expect(t.jackpot).toBe(1);
  });

  it("given a jackpot attempt, when it hits, then the player gets round points and jackpot, which is emptied", () => {
    const t = run(atStake(), { type: "gamble", choice: "jackpot", hit: true });

    expect(total(t, "p3")).toBe(3);
    expect(t.jackpot).toBe(0);
  });

  it("given a jackpot attempt, when it misses, then the round points join the jackpot", () => {
    const t = run(atStake(), { type: "gamble", choice: "jackpot", hit: false });

    expect(total(t, "p3")).toBe(0);
    expect(t.jackpot).toBe(3);
  });

  it("given a jackpot, when the round ends, then it stands in the next", () => {
    let t = run(atStake(), bank);

    t = run(duel(t, "p4", "p1"), bank);

    expect(t.round).toBe(2);
    expect(t.jackpot).toBe(1);
  });
});

describe("the bounty", () => {
  it("given a player wins rounds in a row, when each ends, then the bounty grows by 3", () => {
    const one = sweep(started(3), "p1");
    const two = sweep(one, "p1");

    expect(one.bounty).toEqual({ playerId: "p1", points: 3 });
    expect(two.bounty).toEqual({ playerId: "p1", points: 6 });
  });

  it("given a bounty, when its holder is knocked out, then the winner gets it at once and the holder loses nothing", () => {
    let t = run(sweep(started(3), "p1"), {
      type: "challenger",
      playerId: "p2",
    });

    t = duel(t, "p1", "p2");

    expect(total(t, "p2")).toBe(1 + 3);
    expect(total(t, "p1")).toBe(7);
    expect(t.bounty).toBeNull();
  });

  it("given a bounty won, when its winner then loses a gamble, then the bounty is kept", () => {
    let t = run(sweep(started(3), "p1"), {
      type: "challenger",
      playerId: "p2",
    });
    t = run(duel(t, "p1", "p2"), bank);

    t = run(duel(t, "p3", "p3"), {
      type: "gamble",
      choice: "gamble",
      hit: false,
    });

    expect(total(t, "p2")).toBe(1 + 3);
    expect(t.jackpot).toBe(2);
  });

  it("given a bounty was claimed, when another wins the round, then theirs starts at 3", () => {
    const t = sweep(sweep(sweep(started(3), "p1"), "p1"), "p2");

    expect(t.bounty).toEqual({ playerId: "p2", points: 3 });
  });
});

describe("the end", () => {
  const rounds = (players: number, winners: string[]) =>
    winners.reduce(sweep, started(players));

  it("given six rounds, when one player leads, then they win the tournament", () => {
    const t = rounds(3, ["p1", "p1", "p1", "p1", "p1", "p1"]);

    expect(t.phase).toEqual({ name: "finished", winnerId: "p1" });
    expect(standings(t)[0].total).toBe(42);
  });

  /** The last duel is lost by p1, who ties by taking a jackpot of 3. */
  const tied = (): Tournament => {
    const t = run(rounds(2, ["p1", "p2", "p1", "p2", "p1"]), {
      type: "challenger",
      playerId: "p2",
    });
    return { ...duel(t, "p1", "p2"), jackpot: 3 };
  };

  it("given a shared lead after six rounds, when the last is over, then there is sudden death from 5 m", () => {
    const t = run(tied(), { type: "gamble", choice: "jackpot", hit: true });

    expect(t.players.map((p) => p.total)).toEqual([33, 33]);
    expect(t.phase).toEqual({
      name: "suddenDeath",
      playerIds: ["p1", "p2"],
      distance: 5,
    });
  });

  const suddenDeath = (playerIds: string[], distance: number): Tournament => ({
    ...started(3),
    phase: { name: "suddenDeath", playerIds, distance },
  });

  it("given sudden death, when some hit, then those who missed are out and the distance grows", () => {
    const t = run(suddenDeath(["p1", "p2", "p3"], 5), {
      type: "suddenDeath",
      hits: ["p3", "p1"],
    });

    expect(t.phase).toEqual({
      name: "suddenDeath",
      playerIds: ["p1", "p3"],
      distance: 6,
    });
  });

  it("given sudden death at 10 m, when all miss, then all go on from 10 m", () => {
    const t = run(suddenDeath(["p1", "p2"], 10), {
      type: "suddenDeath",
      hits: [],
    });

    expect(t.phase).toEqual({
      name: "suddenDeath",
      playerIds: ["p1", "p2"],
      distance: 10,
    });
  });

  it("given sudden death, when only one hits, then they win", () => {
    const t = run(suddenDeath(["p1", "p2"], 7), {
      type: "suddenDeath",
      hits: ["p2"],
    });

    expect(t.phase).toEqual({ name: "finished", winnerId: "p2" });
  });

  it("given sudden death, when a hit is by someone not in it, then it is refused", () => {
    const next = apply(suddenDeath(["p1", "p2"], 7), {
      type: "suddenDeath",
      hits: ["p3"],
    });

    expect(next).toBeNull();
  });
});

describe("events out of turn", () => {
  const putt = { distance: 5, hit: true };

  it.each<TournamentEvent>([
    { type: "register", name: "Late" },
    { type: "withdraw", playerId: "p1" },
    { type: "start" },
    { type: "challenger", playerId: "nobody" },
    { type: "opponent", playerId: "p2" },
    { type: "duel", challenger: putt, opponent: putt },
    bank,
    { type: "suddenDeath", hits: [] },
  ])(
    "given the first challenger is to be named, when $type comes, then it is refused",
    (event) => {
      const next = apply(started(3), event);

      expect(next).toBeNull();
    },
  );

  it("given a player already out, when picked as opponent, then it is refused", () => {
    let t = run(started(3), { type: "challenger", playerId: "p1" });
    t = run(duel(t, "p2", "p1"), bank);

    const next = apply(t, { type: "opponent", playerId: "p2" });

    expect(next).toBeNull();
  });

  it("given a log with an event not allowed, when replayed, then there is no tournament", () => {
    const result = replay([{ type: "start" }, { type: "register", name: "A" }]);

    expect(result).toBeNull();
  });
});

describe("any number of players", () => {
  it.each([2, 3, 5, 8, 12, 20])(
    "given %d players, when six rounds are played, then there is a winner",
    (players) => {
      const winners = ["p1", "p1", "p1", "p1", "p1", "p1"];

      const t = winners.reduce(sweep, started(players));

      expect(t.phase).toEqual({ name: "finished", winnerId: "p1" });
    },
  );
});
