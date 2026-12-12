// Test tooling: measures a level against the rules for a good level in
// docs/crazy-trains.md (Level design). It is no part of the game.
import { newGame, type Game, type Train } from "../game";
import type { Level } from "../level";
import {
  across,
  buildNetwork,
  cellsOf,
  routesAt,
  switchOn,
  type Network,
  type Port,
} from "../network";
import { waysHome } from "./autopilot";

/** A train's length in tiles: a tile holds three cars. */
export const trainLength = (cars: number): number => (cars + 1) / 3;

/** How many tiles hold track. */
export const trackTiles = (level: Level): number =>
  level.pieces.reduce((sum, p) => sum + cellsOf(p).length, 0);

/** Track tiles per train, in that level's train lengths. */
export function room(level: Level): number {
  const length =
    level.trains.reduce((sum, t) => sum + trainLength(t.cars), 0) /
    level.trains.length;
  return trackTiles(level) / level.trains.length / length;
}

const otherEnd = (network: Network, route: number, port: Port): Port => {
  const [a, b] = network.routes[route].ends;
  return a.cell.col === port.cell.col &&
    a.cell.row === port.cell.row &&
    a.side === port.side
    ? b
    : a;
};

/**
 * How far a train drives before its nose reaches the first switch ahead.
 * Until then its way is fixed: stations pass it on the through track.
 */
export function toFirstSwitch(network: Network, train: Train): number {
  const route = network.routes[train.leg.route];
  let d = route.path.length - train.distance;
  let port = across(network, train.leg.forward ? route.ends[1] : route.ends[0]);
  while (port) {
    const routes = routesAt(network, port);
    if (switchOn(network, routes[0].piece)) return d;
    const on = routes.find((r) => r.platform === undefined) ?? routes[0];
    d += on.path.length;
    port = across(network, otherEnd(network, on.id, port));
  }
  return d;
}

/** Each train's distance to its first switch, in train order. */
export function startDistances(game: Game): number[] {
  return game.trains.map((t) => toFirstSwitch(game.network, t));
}

const isNode = (network: Network, piece: number): boolean =>
  network.pieces[piece].kind === "station" || !!switchOn(network, piece);

/**
 * The stretches of plain track between neighbouring switches and
 * stations, each as its number of tiles, once each.
 */
export function stretches(network: Network): number[] {
  const seen = new Set<string>();
  const found: number[] = [];
  const name = (p: Port) => `${p.cell.col},${p.cell.row},${p.side}`;
  for (const route of network.routes) {
    if (!isNode(network, route.piece)) continue;
    for (const end of route.ends) {
      if (seen.has(name(end))) continue;
      seen.add(name(end));
      let tiles = 0;
      let port = across(network, end);
      while (port) {
        const [on] = routesAt(network, port);
        if (isNode(network, on.piece)) break;
        tiles += cellsOf(network.pieces[on.piece]).length;
        port = across(network, otherEnd(network, on.id, port));
      }
      if (port) seen.add(name(port));
      found.push(tiles);
    }
  }
  return found;
}

const wayLength = (network: Network, way: { route: number }[]): number =>
  way.reduce((sum, n) => sum + network.routes[n.route].path.length, 0);

/** The lengths of a train's `k` shortest ways home, shortest first. */
export function wayLengths(game: Game, train: Train, k: number): number[] {
  return waysHome(game.network, train.leg, train.target, k).map((w) =>
    wayLength(game.network, w),
  );
}

/** A level's network and a game of it at normal speed. */
export function survey(level: Level) {
  const network = buildNetwork(level.cols, level.rows, level.pieces);
  const game = newGame(level, "normal");
  return { network, game };
}
