// Points, sides and paths on the grid. One unit is one tile; x grows to
// the east and y to the south, so a tile at (col, row) spans
// [col, col + 1] x [row, row + 1].

export type Side = "N" | "E" | "S" | "W";

export interface Cell {
  col: number;
  row: number;
}

export interface Point {
  x: number;
  y: number;
}

export const OPPOSITE: Record<Side, Side> = { N: "S", E: "W", S: "N", W: "E" };

const STEP: Record<Side, Cell> = {
  N: { col: 0, row: -1 },
  E: { col: 1, row: 0 },
  S: { col: 0, row: 1 },
  W: { col: -1, row: 0 },
};

/** The cell across `side` of `cell`. */
export function neighbour(cell: Cell, side: Side): Cell {
  return { col: cell.col + STEP[side].col, row: cell.row + STEP[side].row };
}

/** The middle of `side` of `cell`. */
export function sidePoint(cell: Cell, side: Side): Point {
  return {
    x: cell.col + 0.5 + STEP[side].col / 2,
    y: cell.row + 0.5 + STEP[side].row / 2,
  };
}

/** The centre of `cell`. */
export function centre(cell: Cell): Point {
  return { x: cell.col + 0.5, y: cell.row + 0.5 };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** A line through points, measured along its length. */
export interface Path {
  points: Point[];
  /** How far along the path each point is. */
  at: number[];
  length: number;
}

export function pathOf(points: Point[]): Path {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    at.push(at[i - 1] + distance(points[i - 1], points[i]));
  }
  return { points, at, length: at[at.length - 1] };
}

/** The point `d` along `path`, held to its ends. */
export function pointAt(path: Path, d: number): Point {
  const { points, at } = path;
  if (d <= 0) return points[0];
  let i = 1;
  while (i < points.length - 1 && at[i] < d) i++;
  const span = at[i] - at[i - 1];
  const t = Math.min(1, (d - at[i - 1]) / span);
  const a = points[i - 1];
  const b = points[i];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The direction of travel `d` along `path`, in degrees (0 is east). */
export function headingAt(path: Path, d: number): number {
  const before = pointAt(path, d - 0.02);
  const after = pointAt(path, d + 0.02);
  return (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
}

const SAMPLES = 12;

/** A cubic Bézier curve from `a` to `b`, as points along it. */
export function bezier(a: Point, c1: Point, c2: Point, b: Point): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const u = 1 - t;
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    points.push({
      x: w[0] * a.x + w[1] * c1.x + w[2] * c2.x + w[3] * b.x,
      y: w[0] * a.y + w[1] * c1.y + w[2] * c2.y + w[3] * b.y,
    });
  }
  return points;
}

/** The point a fraction `t` of the way from `a` to `b`. */
export function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
