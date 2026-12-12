import { describe, expect, it } from "vitest";
import {
  bezier,
  centre,
  distance,
  headingAt,
  lerp,
  neighbour,
  pathOf,
  pointAt,
  sidePoint,
} from "../geometry";

describe("neighbour", () => {
  it.each([
    ["N", { col: 2, row: 1 }],
    ["E", { col: 3, row: 2 }],
    ["S", { col: 2, row: 3 }],
    ["W", { col: 1, row: 2 }],
  ] as const)(
    "given a tile, when the tile across its %s side is asked for, then it is the one next to it there",
    (side, expected) => {
      const cell = { col: 2, row: 2 };

      const next = neighbour(cell, side);

      expect(next).toEqual(expected);
    },
  );
});

describe("sidePoint", () => {
  it.each([
    ["N", { x: 2.5, y: 1 }],
    ["E", { x: 3, y: 1.5 }],
    ["S", { x: 2.5, y: 2 }],
    ["W", { x: 2, y: 1.5 }],
  ] as const)(
    "given a tile, when the middle of its %s side is asked for, then it lies on that edge",
    (side, expected) => {
      const cell = { col: 2, row: 1 };

      const point = sidePoint(cell, side);

      expect(point).toEqual(expected);
    },
  );

  it("given a tile, when its centre is asked for, then it is half a tile in from its corner", () => {
    const cell = { col: 2, row: 1 };

    const point = centre(cell);

    expect(point).toEqual({ x: 2.5, y: 1.5 });
  });
});

describe("paths", () => {
  const corner = pathOf([
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 3, y: 4 },
  ]);

  it("given points, when they make a path, then its length adds up the gaps between them", () => {
    const length = corner.length;

    expect(length).toBe(7);
  });

  it.each([
    [-1, { x: 0, y: 0 }],
    [1.5, { x: 1.5, y: 0 }],
    [5, { x: 3, y: 2 }],
    [9, { x: 3, y: 4 }],
  ])(
    "given a path, when the point %d along it is asked for, then it is that far along, held to the ends",
    (d, expected) => {
      const point = pointAt(corner, d);

      expect(point).toEqual(expected);
    },
  );

  it.each([
    [1, 0],
    [5, 90],
  ])(
    "given a path, when the heading %d along it is asked for, then it is %d degrees",
    (d, expected) => {
      const heading = headingAt(corner, d);

      expect(heading).toBeCloseTo(expected);
    },
  );

  it("given two points, when the distance between them is asked for, then it is the straight line", () => {
    const d = distance({ x: 1, y: 1 }, { x: 4, y: 5 });

    expect(d).toBe(5);
  });

  it("given two points, when a fraction of the way is asked for, then it lies between them", () => {
    const point = lerp({ x: 0, y: 0 }, { x: 4, y: 2 }, 0.25);

    expect(point).toEqual({ x: 1, y: 0.5 });
  });

  it("given a curve, when it is sampled, then it starts and ends at its ends and bends towards its handles", () => {
    const points = bezier(
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 0 },
    );

    expect([points[0], points[points.length - 1]]).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]);
    expect(points[6].y).toBeCloseTo(0.75);
  });
});
