// The railway: the pieces a level lays on its tiles, the routes a train
// can take across each piece, and the switches that choose between them.
import {
  OPPOSITE,
  bezier,
  centre,
  lerp,
  neighbour,
  pathOf,
  sidePoint,
  type Cell,
  type Path,
  type Point,
  type Side,
} from "./geometry";

/**
 * What lies on a tile.
 * - straight: track from one side to the opposite one.
 * - curve: track between two sides at a right angle.
 * - junction: a stem that splits into the track straight on and a branch
 *   curving off to `branch`; its switch picks one for a train from the stem.
 * - crossing: two straight tracks across each other, nothing to switch.
 * - station: two tiles in a row (east of `at` along "EW", south along
 *   "NS"). From each end a Y splits into a through track and a platform
 *   track on the `platform` side, which join again at the other end; each
 *   Y's switch picks the track for a train coming in at its end.
 */
export type Piece =
  | { kind: "straight"; at: Cell; ends: [Side, Side] }
  | { kind: "curve"; at: Cell; ends: [Side, Side] }
  | { kind: "junction"; at: Cell; stem: Side; branch: Side }
  | { kind: "crossing"; at: Cell }
  | {
      kind: "station";
      at: Cell;
      station: string;
      along: "EW" | "NS";
      platform: Side;
    };

/** Where track leaves a tile: one of its sides. */
export interface Port {
  cell: Cell;
  side: Side;
}

/** A way across a piece, from one port to another (and back). */
export interface Route {
  id: number;
  piece: number;
  ends: [Port, Port];
  path: Path;
  /** The station whose platform this is. */
  platform?: string;
}

/** Where a train coming in at `port` has a choice of `routes`. */
export interface Switch {
  id: string;
  port: Port;
  routes: number[];
  /** Where the switch is drawn and tapped, and how far it reaches. */
  at: Point;
  radius: number;
}

export interface Network {
  cols: number;
  rows: number;
  pieces: Piece[];
  routes: Route[];
  switches: Switch[];
}

export const portKey = (p: Port): string =>
  `${p.cell.col},${p.cell.row},${p.side}`;

/** How far a station's tracks lie from its middle line. */
const LANE = 0.2;
/** How long each Y of a station is. */
const Y_LENGTH = 0.4;

/** The cells a piece covers. */
export function cellsOf(piece: Piece): Cell[] {
  if (piece.kind !== "station") return [piece.at];
  const { col, row } = piece.at;
  return piece.along === "EW"
    ? [piece.at, { col: col + 1, row }]
    : [piece.at, { col, row: row + 1 }];
}

interface Way {
  ends: [Port, Port];
  points: Point[];
  platform?: string;
}

function curve(cell: Cell, a: Side, b: Side): Point[] {
  const from = sidePoint(cell, a);
  const to = sidePoint(cell, b);
  const mid = centre(cell);
  // 0.55 of the way to the corner's centre makes a near-circular quarter.
  return bezier(from, lerp(from, mid, 0.55), lerp(to, mid, 0.55), to);
}

function straight(cell: Cell, a: Side, b: Side): Point[] {
  return [sidePoint(cell, a), sidePoint(cell, b)];
}

function stationWays(piece: Extract<Piece, { kind: "station" }>): Way[] {
  const [first, last] = cellsOf(piece);
  const [inSide, outSide]: [Side, Side] =
    piece.along === "EW" ? ["W", "E"] : ["N", "S"];
  const a = sidePoint(first, inSide);
  const b = sidePoint(last, outSide);
  const along = piece.along === "EW" ? { x: 1, y: 0 } : { x: 0, y: 1 };
  const toPlatform = sidePoint({ col: 0, row: 0 }, piece.platform);
  const out = { x: (toPlatform.x - 0.5) * 2, y: (toPlatform.y - 0.5) * 2 };
  const at = (p: Point, forward: number, lane: number): Point => ({
    x: p.x + along.x * forward + out.x * lane,
    y: p.y + along.y * forward + out.y * lane,
  });
  const lane = (offset: number): Point[] => [
    ...bezier(
      a,
      at(a, Y_LENGTH / 2, 0),
      at(a, Y_LENGTH / 2, offset),
      at(a, Y_LENGTH, offset),
    ),
    ...bezier(
      at(b, -Y_LENGTH, offset),
      at(b, -Y_LENGTH / 2, offset),
      at(b, -Y_LENGTH / 2, 0),
      b,
    ),
  ];
  const ends: [Port, Port] = [
    { cell: first, side: inSide },
    { cell: last, side: outSide },
  ];
  return [
    { ends, points: lane(-LANE) },
    { ends, points: lane(LANE), platform: piece.station },
  ];
}

function waysOf(piece: Piece): Way[] {
  const port = (side: Side): Port => ({ cell: piece.at, side });
  switch (piece.kind) {
    case "straight":
    case "curve": {
      const [a, b] = piece.ends;
      const points =
        piece.kind === "straight"
          ? straight(piece.at, a, b)
          : curve(piece.at, a, b);
      return [{ ends: [port(a), port(b)], points }];
    }
    case "junction": {
      const ahead = OPPOSITE[piece.stem];
      return [
        {
          ends: [port(piece.stem), port(ahead)],
          points: straight(piece.at, piece.stem, ahead),
        },
        {
          ends: [port(piece.stem), port(piece.branch)],
          points: curve(piece.at, piece.stem, piece.branch),
        },
      ];
    }
    case "crossing":
      return [
        { ends: [port("N"), port("S")], points: straight(piece.at, "N", "S") },
        { ends: [port("W"), port("E")], points: straight(piece.at, "W", "E") },
      ];
    case "station":
      return stationWays(piece);
  }
}

function switchAt(port: Port, piece: Piece): Pick<Switch, "at" | "radius"> {
  if (piece.kind !== "station") return { at: centre(port.cell), radius: 0.5 };
  // A station's switch sits on its Y, at the end the port is on.
  return {
    at: lerp(sidePoint(port.cell, port.side), centre(port.cell), 0.6),
    radius: 0.3,
  };
}

/** Lays a level's pieces; throws when two pieces share a tile. */
export function buildNetwork(
  cols: number,
  rows: number,
  pieces: Piece[],
): Network {
  const taken = new Set<string>();
  for (const piece of pieces) {
    for (const cell of cellsOf(piece)) {
      const key = `${cell.col},${cell.row}`;
      if (taken.has(key)) throw new Error(`Two pieces on tile ${key}`);
      taken.add(key);
    }
  }
  const routes: Route[] = [];
  const byPort = new Map<string, number[]>();
  pieces.forEach((piece, index) => {
    for (const way of waysOf(piece)) {
      const route: Route = {
        id: routes.length,
        piece: index,
        ends: way.ends,
        path: pathOf(way.points),
        ...(way.platform ? { platform: way.platform } : {}),
      };
      routes.push(route);
      for (const end of way.ends) {
        const key = portKey(end);
        byPort.set(key, [...(byPort.get(key) ?? []), route.id]);
      }
    }
  });
  const switches: Switch[] = [];
  for (const [id, ids] of byPort) {
    if (ids.length < 2) continue;
    const route = routes[ids[0]];
    const port = route.ends.find((e) => portKey(e) === id)!;
    switches.push({
      id,
      port,
      routes: ids,
      ...switchAt(port, pieces[route.piece]),
    });
  }
  return { cols, rows, pieces, routes, switches };
}

/** The routes that start or end at `port`. */
export function routesAt(network: Network, port: Port): Route[] {
  const key = portKey(port);
  return network.routes.filter((r) => r.ends.some((e) => portKey(e) === key));
}

/** The port a train leaving by `port` comes in at, if track goes on. */
export function across(network: Network, port: Port): Port | undefined {
  const next: Port = {
    cell: neighbour(port.cell, port.side),
    side: OPPOSITE[port.side],
  };
  return routesAt(network, next).length > 0 ? next : undefined;
}

/** The switch for trains coming in at `port`, if they have a choice. */
export function switchFor(network: Network, port: Port): Switch | undefined {
  const key = portKey(port);
  return network.switches.find((s) => s.id === key);
}
