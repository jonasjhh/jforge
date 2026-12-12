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
 *   curving off to `branch`.
 * - wye: a stem that splits into two branches, curving off to either side.
 * - threeway: a stem that splits three ways: straight on, and curving off
 *   to either side.
 * - crossing: two straight tracks across each other, nothing to switch.
 * - slip: a crossing whose tracks can also turn into each other: set to
 *   cross, its two straights are open; set to turn, a curve between the
 *   `turn` sides and one between the two sides opposite them.
 * - station: two tiles in a row (east of `at` along "EW", south along
 *   "NS"). From each end a Y splits into a through track and a platform
 *   track on the `platform` side, which join again at the other end. It
 *   has no switch: a train bound for the station takes the platform, and
 *   every other train the through track.
 */
export type Piece =
  | { kind: "straight"; at: Cell; ends: [Side, Side] }
  | { kind: "curve"; at: Cell; ends: [Side, Side] }
  | { kind: "junction"; at: Cell; stem: Side; branch: Side }
  | { kind: "wye"; at: Cell; stem: Side }
  | { kind: "threeway"; at: Cell; stem: Side }
  | { kind: "crossing"; at: Cell }
  | { kind: "slip"; at: Cell; turn: [Side, Side] }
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

/**
 * A piece's points: each setting opens some of its routes and closes the
 * rest. A train comes in on the open route at its port; driving onto a
 * closed route, from either end, derails it.
 */
export interface Switch {
  /** The tile of its piece, "col,row". */
  id: string;
  piece: number;
  /** The routes each setting opens, the first setting first. */
  settings: number[][];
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

/** The two sides at right angles to `side`, clockwise first. */
const SIDEWAYS: Record<Side, [Side, Side]> = {
  N: ["E", "W"],
  E: ["S", "N"],
  S: ["W", "E"],
  W: ["N", "S"],
};

/** Track across `cell` from `a` to `b`: straight if opposite, else curved. */
function line(cell: Cell, a: Side, b: Side): Way {
  return {
    ends: [
      { cell, side: a },
      { cell, side: b },
    ],
    points: OPPOSITE[a] === b ? straight(cell, a, b) : curve(cell, a, b),
  };
}

function waysOf(piece: Piece): Way[] {
  switch (piece.kind) {
    case "straight":
    case "curve":
      return [line(piece.at, ...piece.ends)];
    case "junction":
      return [
        line(piece.at, piece.stem, OPPOSITE[piece.stem]),
        line(piece.at, piece.stem, piece.branch),
      ];
    case "wye":
      return SIDEWAYS[piece.stem].map((side) =>
        line(piece.at, piece.stem, side),
      );
    case "threeway":
      return [
        line(piece.at, piece.stem, OPPOSITE[piece.stem]),
        ...SIDEWAYS[piece.stem].map((side) => line(piece.at, piece.stem, side)),
      ];
    case "crossing":
      return [line(piece.at, "N", "S"), line(piece.at, "W", "E")];
    case "slip": {
      const [a, b] = piece.turn;
      return [
        line(piece.at, "N", "S"),
        line(piece.at, "W", "E"),
        line(piece.at, a, b),
        line(piece.at, OPPOSITE[a], OPPOSITE[b]),
      ];
    }
    case "station":
      return stationWays(piece);
  }
}

/** Which of a piece's routes (by their place in its ways) each setting opens. */
function settingsOf(piece: Piece): number[][] {
  switch (piece.kind) {
    case "straight":
    case "curve":
    case "crossing":
    case "station":
      return [];
    case "junction":
    case "wye":
      return [[0], [1]];
    case "threeway":
      return [[0], [1], [2]];
    case "slip":
      return [
        [0, 1],
        [2, 3],
      ];
  }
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
  const switches: Switch[] = [];
  pieces.forEach((piece, index) => {
    const first = routes.length;
    for (const way of waysOf(piece)) {
      routes.push({
        id: routes.length,
        piece: index,
        ends: way.ends,
        path: pathOf(way.points),
        ...(way.platform ? { platform: way.platform } : {}),
      });
    }
    const settings = settingsOf(piece);
    if (settings.length > 0) {
      switches.push({
        id: `${piece.at.col},${piece.at.row}`,
        piece: index,
        settings: settings.map((open) => open.map((i) => first + i)),
      });
    }
  });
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

/** The switch on a piece, if it has points. */
export function switchOn(network: Network, piece: number): Switch | undefined {
  return network.switches.find((s) => s.piece === piece);
}
