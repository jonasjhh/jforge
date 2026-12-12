import { describe, expect, it } from "vitest";
import {
  CAR_GAP,
  STOP_SECONDS,
  allCars,
  carsOf,
  crashMessage,
  flip,
  isLocked,
  newGame,
  start,
  step,
  type Crash,
  type Game,
  type Speed,
} from "../game";
import type { Level, TrainSpec } from "../level";
import { LEVELS } from "../levels";
import type { Piece } from "../network";

const station = (id: string, col: number): Piece => ({
  kind: "station",
  at: { col, row: 0 },
  station: id,
  along: "EW",
  platform: "N",
});

const train = (spec: Partial<TrainSpec> = {}): TrainSpec => ({
  id: "1",
  from: "A",
  target: "B",
  leaves: "E",
  cars: 0,
  ...spec,
});

/** A at the west end of a line, B further east, and then the edge. */
const line = (trains: TrainSpec[] = [train()]): Level => ({
  id: "line",
  name: "Line",
  cols: 5,
  rows: 1,
  stations: [
    { id: "A", name: "A", colour: "#00f" },
    { id: "B", name: "B", colour: "#f80" },
  ],
  pieces: [
    station("A", 0),
    { kind: "straight", at: { col: 2, row: 0 }, ends: ["W", "E"] },
    station("B", 3),
  ],
  trains,
});

/** A on a line into a junction set straight on, then B: a fork to the south. */
const fork = (): Level => ({
  ...line(),
  id: "fork",
  cols: 6,
  rows: 2,
  pieces: [
    station("A", 0),
    { kind: "straight", at: { col: 2, row: 0 }, ends: ["W", "E"] },
    { kind: "junction", at: { col: 3, row: 0 }, stem: "E", branch: "S" },
    station("B", 4),
  ],
});

/** Plays `seconds` in small steps, throwing switches at their times. */
function play(
  game: Game,
  seconds: number,
  flips: [number, string][] = [],
): Game {
  let g = start(game);
  for (let t = 0; t < seconds && g.status === "running"; t += 0.05) {
    for (const [at, id] of flips) if (Math.abs(t - at) < 0.025) g = flip(g, id);
    g = step(g, 0.05);
  }
  return g;
}

/** Plays in small steps until `done` holds. */
function playUntil(game: Game, done: (g: Game) => boolean): Game {
  let g = start(game);
  while (!done(g) && g.status === "running") g = step(g, 0.05);
  return g;
}

describe("a new game", () => {
  it("given a level, when a game starts, then each train waits on its station's platform, near the end it leaves by", () => {
    const game = newGame(line(), "normal");

    const [car] = carsOf(game.network, game.trains[0]);

    expect(game.status).toBe("ready");
    expect(car.point.x).toBeCloseTo(1.6, 1);
    expect(car.point.y).toBeCloseTo(0.3, 1);
    expect(car.heading).toBeCloseTo(0, -1);
  });

  it("given a train leaving its station to the west, when the game starts, then it faces west near the west end", () => {
    const game = newGame(line([train({ leaves: "W" })]), "normal");

    const [car] = carsOf(game.network, game.trains[0]);

    expect(car.point.x).toBeCloseTo(0.4, 1);
    expect(Math.abs(car.heading)).toBeCloseTo(180, -1);
  });

  it("given a level, when a game starts, then a station a train starts at is set to its platform and every other switch to its first setting", () => {
    const game = newGame(line(), "normal");

    const settings = game.switches;

    expect(settings).toEqual({ "0,0": 1, "3,0": 0 });
  });

  it("given a train from a station that isn't there, when a game starts, then it is refused", () => {
    const level = line([train({ from: "C" })]);

    const make = () => newGame(level, "normal");

    expect(make).toThrow("No station C");
  });

  it("given a ready game, when time passes, then nothing moves until it is started", () => {
    const game = newGame(line(), "normal");

    const later = step(game, 5);

    expect(later).toBe(game);
  });

  it("given a running game, when it is started again, then nothing changes", () => {
    const game = start(newGame(line(), "normal"));

    const again = start(game);

    expect(again).toBe(game);
  });
});

describe("driving", () => {
  it("given a train switched onto its target's platform, when it gets there, then it stops for a moment, then leaves the map and the level is won", () => {
    const game = flip(newGame(line(), "normal"), "3,0");

    const stopping = play(game, 5);
    const after = step(stopping, STOP_SECONDS);

    expect(stopping.trains[0].state).toBe("stopping");
    expect(stopping.status).toBe("running");
    expect(after.trains[0].state).toBe("arrived");
    expect(after.status).toBe("won");
  });

  it("given a stopping train, when less than its stop has passed, then it is still waiting", () => {
    const stopping = playUntil(
      flip(newGame(line(), "normal"), "3,0"),
      (g) => g.trains[0].state === "stopping",
    );

    const after = step(stopping, STOP_SECONDS / 4);

    expect(after.trains[0]).toMatchObject({
      state: "stopping",
      waiting: STOP_SECONDS - STOP_SECONDS / 4,
    });
  });

  it("given a train switched through its target, when it runs off the end of the track, then it crashes there", () => {
    const game = newGame(line(), "normal");

    const after = play(game, 10);

    expect(after.status).toBe("lost");
    expect(after.crash).toEqual({
      at: { x: 5, y: 0.5 },
      cause: { kind: "end", train: "1" },
    });
  });

  it("given a train switched onto a platform that isn't its target's, when it gets to the stop, then it crashes", () => {
    const game = flip(newGame(line([train({ target: "A" })]), "normal"), "3,0");

    const after = play(game, 10);

    expect(after.status).toBe("lost");
    expect(after.crash?.at.x).toBeCloseTo(4.6, 1);
    expect(after.crash?.at.y).toBeCloseTo(0.3, 1);
    expect(after.crash?.cause).toEqual({
      kind: "platform",
      train: "1",
      station: "B",
    });
  });

  it("given two trains heading at each other, when they meet, then they crash between them", () => {
    const level = line([
      train(),
      train({ id: "2", from: "B", target: "A", leaves: "W" }),
    ]);

    const after = play(newGame(level, "normal"), 10);

    expect(after.status).toBe("lost");
    expect(after.crash?.at.x).toBeCloseTo(2.5, 0);
    expect(after.crash?.cause).toEqual({
      kind: "collision",
      trains: ["1", "2"],
    });
  });

  it("given a junction set to its branch, when a train comes in on its straight track from the far end, then it crashes at the switch", () => {
    const game = flip(newGame(fork(), "normal"), "3,0");

    const after = play(game, 10);

    expect(after.status).toBe("lost");
    expect(after.crash).toEqual({
      at: { x: 3, y: 0.5 },
      cause: { kind: "switch", train: "1", switch: "3,0" },
    });
  });

  it("given a junction set straight on, when a train comes in from the far end, then it drives on through", () => {
    const game = flip(newGame(fork(), "normal"), "4,0");

    const after = play(game, 10);

    expect(after.status).toBe("won");
  });

  it.each([
    ["slow", 7],
    ["normal", 5],
    ["fast", 3.5],
  ] as const)(
    "given the %s speed, when a train drives to its stop, then it gets there within %d seconds",
    (speed, seconds) => {
      const game = flip(newGame(line(), speed as Speed), "3,0");

      const after = play(game, seconds);

      expect(after.trains[0].state).not.toBe("running");
    },
  );

  it("given the slow speed, when as long passes as a fast train needs, then the slow train is not there yet", () => {
    const game = flip(newGame(line(), "slow"), "3,0");

    const after = play(game, 3.5);

    expect(after.trains[0].state).toBe("running");
  });

  it("given a lost game, when time passes, then nothing moves", () => {
    const lost = play(newGame(line(), "normal"), 10);

    const later = step(lost, 1);

    expect(later).toBe(lost);
  });
});

describe("cars", () => {
  it("given a train with two cars, when it waits at its station, then the cars follow the locomotive a third of a tile apart", () => {
    const game = newGame(line([train({ cars: 2 })]), "normal");

    const xs = carsOf(game.network, game.trains[0]).map((c) => c.point.x);

    expect(xs[0] - xs[1]).toBeCloseTo(CAR_GAP, 1);
    expect(xs[1] - xs[2]).toBeCloseTo(CAR_GAP, 1);
  });

  it("given a train whose locomotive has left the station, when its cars are placed, then the last is still on the platform", () => {
    const game = newGame(line([train({ cars: 2 })]), "normal");

    const after = play(game, 1);
    const cars = carsOf(after.network, after.trains[0]);

    expect(cars[0].route).not.toBe(cars[2].route);
    expect(after.network.routes[cars[2].route].platform).toBe("A");
  });

  it("given a train longer than the track behind it, when its cars are placed, then they wait at the start of the first route", () => {
    const game = newGame(line([train({ cars: 8 })]), "normal");

    const cars = carsOf(game.network, game.trains[0]);

    expect(cars[8].point).toEqual(cars[7].point);
    expect(cars[8].point.x).toBeCloseTo(0);
  });

  it("given an arrived train, when every car is asked for, then it has none on the map", () => {
    const won = step(play(flip(newGame(line(), "normal"), "3,0"), 5), 1);

    const cars = allCars(won);

    expect(cars).toEqual([]);
  });
});

describe("switches", () => {
  it("given a free switch, when it is thrown, then it moves to its next route, and back", () => {
    const game = newGame(line(), "normal");

    const once = flip(game, "3,0");
    const twice = flip(once, "3,0");

    expect(once.switches["3,0"]).toBe(1);
    expect(twice.switches["3,0"]).toBe(0);
  });

  it("given a train on a station, when its switch is thrown, then it doesn't move", () => {
    const game = newGame(line(), "normal");
    const sw = game.network.switches.find((s) => s.id === "0,0")!;

    const after = flip(game, "0,0");

    expect(isLocked(game, sw)).toBe(true);
    expect(after).toBe(game);
  });

  it("given a train that has left a station, when the station's switch is thrown, then it moves", () => {
    const game = play(newGame(line(), "normal"), 3);
    const sw = game.network.switches.find((s) => s.id === "0,0")!;

    const after = flip(game, "0,0");

    expect(isLocked(game, sw)).toBe(false);
    expect(after.switches["0,0"]).toBe(0);
  });

  it("given an unknown switch, when it is thrown, then nothing changes", () => {
    const game = newGame(line(), "normal");

    const after = flip(game, "9,9");

    expect(after).toBe(game);
  });

  it("given a lost game, when a switch is thrown, then nothing changes", () => {
    const lost = play(newGame(line(), "normal"), 10);

    const after = flip(lost, "3,0");

    expect(after).toBe(lost);
  });
});

describe("crash messages", () => {
  const game = newGame(line(), "normal");

  it.each([
    [
      { kind: "switch", train: "1", switch: "3,0" },
      "Train 1 drove into station B, which was set the other way. Set a switch for the track a train comes in on before it gets there.",
    ],
    [
      { kind: "platform", train: "1", station: "A" },
      "Train 1 pulled in at station A's platform, but it is bound for B. Set a station to through for trains bound elsewhere.",
    ],
    [{ kind: "end", train: "1" }, "Train 1 ran off the end of the track."],
    [
      { kind: "collision", trains: ["1", "2"] },
      "Trains 1 and 2 ran into each other. Send them different ways, or one after the other.",
    ],
  ] as const)(
    "given a crash of kind %o, when it is put in words, then it says what went wrong",
    (cause, words) => {
      const crash = { at: { x: 0, y: 0 }, cause } as Crash;

      const message = crashMessage(game, crash);

      expect(message).toBe(words);
    },
  );
});

describe("a crash at a junction", () => {
  it("given a junction set the other way, when the crash is put in words, then it names the junction's tile", () => {
    const game = newGame(fork(), "normal");
    const crash: Crash = {
      at: { x: 3, y: 0.5 },
      cause: { kind: "switch", train: "1", switch: "3,0" },
    };

    const message = crashMessage(game, crash);

    expect(message).toMatch(
      /^Train 1 drove into the switch at column 4, row 1,/,
    );
  });
});

describe("level 1", () => {
  const [level] = LEVELS;

  it("given level 1 with its switches as they start, when it is played, then the trains meet head on, on the east side", () => {
    const game = newGame(level, "normal");

    const after = play(game, 30);

    expect(after.status).toBe("lost");
    expect(after.crash).toEqual({
      at: { x: 7.5, y: 3 },
      cause: { kind: "collision", trains: ["1", "2"] },
    });
  });
});
