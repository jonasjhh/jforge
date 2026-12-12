// A level being played: trains driving over the network, the switches'
// settings, and whether every train got home or something crashed.
import { distance, headingAt, lerp, pointAt, type Point } from "./geometry";
import type { Level } from "./level";
import {
  across,
  buildNetwork,
  portKey,
  routesAt,
  switchOn,
  type Network,
  type Port,
  type Route,
  type Switch,
} from "./network";

export type Speed = "slow" | "normal" | "fast";

export const SPEEDS: readonly Speed[] = ["slow", "normal", "fast"];

/** How many tiles a train drives per second at each speed. */
export const TILES_PER_SECOND: Record<Speed, number> = {
  slow: 0.5,
  normal: 0.7,
  fast: 1,
};

/** From one car's middle to the next: a tile holds three. */
export const CAR_GAP = 1 / 3;
/** Cars of two trains closer than this have crashed. */
export const CRASH_DISTANCE = 0.3;
/** How long a train waits at its platform before it leaves the map. */
export const STOP_SECONDS = 1;
/** How far short of a platform's far end a train stops. */
const STOP_SHORT = 0.45;
/** The routes a train remembers behind it, for its cars. */
const TRAIL = 12;

/** A train on one route, driving from its first end or from its last. */
interface Leg {
  route: number;
  forward: boolean;
}

export interface Train {
  id: string;
  target: string;
  cars: number;
  leg: Leg;
  /** How far along its route the locomotive is, in its direction. */
  distance: number;
  /** The routes it drove before this one, oldest first. */
  trail: Leg[];
  /** Whether it came onto its platform route, so must stop on it. */
  stops: boolean;
  state: "running" | "stopping" | "arrived";
  /** Seconds left of its stop at its platform. */
  waiting: number;
}

export interface Car {
  train: string;
  /** 0 for the locomotive. */
  index: number;
  route: number;
  point: Point;
  /** Its heading in degrees, 0 to the east. */
  heading: number;
}

/** What went wrong, for the message the player sees. */
export type Cause =
  /** It drove onto a switch's route that was set the other way. */
  | { kind: "switch"; train: string; switch: string }
  /** It pulled in at a platform of a station it wasn't bound for. */
  | { kind: "platform"; train: string; station: string }
  /** It ran out of track. */
  | { kind: "end"; train: string }
  | { kind: "collision"; trains: [string, string] };

export interface Crash {
  at: Point;
  cause: Cause;
}

export interface Game {
  level: Level;
  network: Network;
  speed: Speed;
  /** For each switch, the index of the route it is set to. */
  switches: Record<string, number>;
  trains: Train[];
  status: "ready" | "running" | "won" | "lost";
  /** Where and why it crashed, once lost. */
  crash: Crash | null;
}

const exitOf = (route: Route, leg: Leg): Port =>
  leg.forward ? route.ends[1] : route.ends[0];

/** Where a platform route's train stops, measured in its direction. */
export const stopAt = (route: Route): number => route.path.length - STOP_SHORT;

function platformOf(network: Network, station: string): Route {
  const route = network.routes.find((r) => r.platform === station);
  if (!route) throw new Error(`No station ${station}`);
  return route;
}

export function newGame(level: Level, speed: Speed): Game {
  const network = buildNetwork(level.cols, level.rows, level.pieces);
  const trains = level.trains.map((spec): Train => {
    const route = platformOf(network, spec.from);
    const forward = route.ends[1].side === spec.leaves;
    return {
      id: spec.id,
      target: spec.target,
      cars: spec.cars,
      leg: { route: route.id, forward },
      distance: stopAt(route),
      trail: [],
      stops: false,
      state: "running",
      waiting: 0,
    };
  });
  // A station a train starts at is set to its platform, for it to leave by.
  const starts = new Set(level.trains.map((t) => t.from));
  const switches = Object.fromEntries(
    network.switches.map((s) => {
      const piece = network.pieces[s.piece];
      const platform = piece.kind === "station" && starts.has(piece.station);
      return [s.id, platform ? 1 : 0];
    }),
  );
  return {
    level,
    network,
    speed,
    switches,
    trains,
    status: "ready",
    crash: null,
  };
}

export function start(game: Game): Game {
  return game.status === "ready" ? { ...game, status: "running" } : game;
}

/** Where a train's locomotive and cars are, locomotive first. */
export function carsOf(network: Network, train: Train): Car[] {
  const legs = [...train.trail, train.leg];
  const cars: Car[] = [];
  for (let index = 0; index <= train.cars; index++) {
    let leg = legs.length - 1;
    let d = train.distance - index * CAR_GAP;
    while (d < 0 && leg > 0) {
      leg--;
      d += network.routes[legs[leg].route].path.length;
    }
    const { route, forward } = legs[leg];
    const path = network.routes[route].path;
    const along = forward ? Math.max(0, d) : path.length - Math.max(0, d);
    const heading = headingAt(path, along);
    cars.push({
      train: train.id,
      index,
      route,
      point: pointAt(path, along),
      heading: forward ? heading : heading + 180,
    });
  }
  return cars;
}

/** Every car of every train still on the map. */
export function allCars(game: Game): Car[] {
  return game.trains
    .filter((t) => t.state !== "arrived")
    .flatMap((t) => carsOf(game.network, t));
}

/** Whether the switches let trains onto `route`. */
export function isOpen(game: Game, route: Route): boolean {
  const sw = switchOn(game.network, route.piece);
  return !sw || sw.settings[game.switches[sw.id]].includes(route.id);
}

type Moved = { train: Train } | { crash: Crash };

/** Drives one train on by `by` tiles. */
function drive(game: Game, start: Train, by: number): Moved {
  let train = { ...start, distance: start.distance + by };
  for (;;) {
    const route = game.network.routes[train.leg.route];
    if (train.stops && route.platform) {
      const stop = stopAt(route);
      if (train.distance >= stop) {
        if (route.platform !== train.target) {
          const cause: Cause = {
            kind: "platform",
            train: train.id,
            station: route.platform,
          };
          return { crash: { at: pointOf(route, train.leg, stop), cause } };
        }
        return {
          train: {
            ...train,
            distance: stop,
            state: "stopping",
            waiting: STOP_SECONDS,
          },
        };
      }
    }
    if (train.distance < route.path.length) return { train };
    const exit = exitOf(route, train.leg);
    const at = pointOf(route, train.leg, route.path.length);
    const next = across(game.network, exit);
    if (!next)
      return { crash: { at, cause: { kind: "end", train: train.id } } };
    const options = routesAt(game.network, next);
    const nextRoute = options.find((o) => isOpen(game, o));
    if (!nextRoute) {
      const sw = switchOn(game.network, options[0].piece)!;
      const cause: Cause = { kind: "switch", train: train.id, switch: sw.id };
      return { crash: { at, cause } };
    }
    train = {
      ...train,
      distance: train.distance - route.path.length,
      trail: [...train.trail, train.leg].slice(-TRAIL),
      leg: {
        route: nextRoute.id,
        forward: portKey(nextRoute.ends[0]) === portKey(next),
      },
      stops: nextRoute.platform !== undefined,
    };
  }
}

function pointOf(route: Route, leg: Leg, d: number): Point {
  return pointAt(route.path, leg.forward ? d : route.path.length - d);
}

/** The first two cars of different trains that touch, if any. */
function collision(game: Game): Crash | null {
  const cars = allCars(game);
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (a.train === b.train) continue;
      if (distance(a.point, b.point) < CRASH_DISTANCE) {
        return {
          at: lerp(a.point, b.point, 0.5),
          cause: { kind: "collision", trains: [a.train, b.train] },
        };
      }
    }
  }
  return null;
}

/** The game `seconds` later. */
export function step(game: Game, seconds: number): Game {
  if (game.status !== "running") return game;
  const by = TILES_PER_SECOND[game.speed] * seconds;
  const trains: Train[] = [];
  for (const train of game.trains) {
    if (train.state === "arrived") {
      trains.push(train);
    } else if (train.state === "stopping") {
      const waiting = train.waiting - seconds;
      trains.push(
        waiting > 0
          ? { ...train, waiting }
          : { ...train, waiting: 0, state: "arrived" },
      );
    } else {
      const moved = drive(game, train, by);
      if ("crash" in moved) {
        return { ...game, status: "lost", crash: moved.crash };
      }
      trains.push(moved.train);
    }
  }
  const next = { ...game, trains };
  const crash = collision(next);
  if (crash) return { ...next, status: "lost", crash };
  if (trains.every((t) => t.state === "arrived")) {
    return { ...next, status: "won" };
  }
  return next;
}

/** Whether a car stands on any of the switch's routes, which locks it. */
export function isLocked(game: Game, sw: Switch): boolean {
  return allCars(game).some(
    (car) => game.network.routes[car.route].piece === sw.piece,
  );
}

/** Throws the switch to its next setting, unless it is locked or play is over. */
export function flip(game: Game, id: string): Game {
  if (game.status === "won" || game.status === "lost") return game;
  const sw = game.network.switches.find((s) => s.id === id);
  if (!sw || isLocked(game, sw)) return game;
  const setting = (game.switches[id] + 1) % sw.settings.length;
  return { ...game, switches: { ...game.switches, [id]: setting } };
}

/** The tile of a switch as the player counts it, from 1. */
export function tileName(id: string): string {
  const [col, row] = id.split(",").map(Number);
  return `column ${col + 1}, row ${row + 1}`;
}

/** What went wrong, in a sentence for the player. */
export function crashMessage(game: Game, crash: Crash): string {
  const name = (station: string) =>
    game.level.stations.find((s) => s.id === station)?.name ?? station;
  const target = (train: string) =>
    name(game.trains.find((t) => t.id === train)!.target);
  const { cause } = crash;
  switch (cause.kind) {
    case "switch": {
      const sw = game.network.switches.find((s) => s.id === cause.switch)!;
      const piece = game.network.pieces[sw.piece];
      const place =
        piece.kind === "station"
          ? `station ${name(piece.station)}`
          : `the switch at ${tileName(cause.switch)}`;
      return `Train ${cause.train} drove into ${place}, which was set the other way. Set a switch for the track a train comes in on before it gets there.`;
    }
    case "platform":
      return `Train ${cause.train} pulled in at station ${name(cause.station)}'s platform, but it is bound for ${target(cause.train)}. Set a station to through for trains bound elsewhere.`;
    case "end":
      return `Train ${cause.train} ran off the end of the track.`;
    case "collision":
      return `Trains ${cause.trains[0]} and ${cause.trains[1]} ran into each other. Send them different ways, or one after the other.`;
  }
}
