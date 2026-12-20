// Crazy trains' levels. They are this game's own content and stay here:
// they share nothing with the other games' content in libs/content.
import type { Cell, Side } from "./geometry";
import type { Level } from "./level";
import type { Piece } from "./network";

const at = (col: number, row: number): Cell => ({ col, row });

const straight = (col: number, row: number, ends: "NS" | "EW"): Piece => ({
  kind: "straight",
  at: at(col, row),
  ends: ends === "NS" ? ["N", "S"] : ["E", "W"],
});

const curve = (col: number, row: number, a: Side, b: Side): Piece => ({
  kind: "curve",
  at: at(col, row),
  ends: [a, b],
});

const junction = (
  col: number,
  row: number,
  stem: Side,
  branch: Side,
): Piece => ({ kind: "junction", at: at(col, row), stem, branch });

const station = (
  col: number,
  row: number,
  id: string,
  along: "EW" | "NS",
  platform: Side,
): Piece => ({
  kind: "station",
  at: at(col, row),
  station: id,
  along,
  platform,
});

/** Straight track from (col, row) on `count` tiles, east or south. */
const run = (
  col: number,
  row: number,
  ends: "NS" | "EW",
  count: number,
): Piece[] =>
  Array.from({ length: count }, (_, i) =>
    ends === "EW" ? straight(col + i, row, ends) : straight(col, row + i, ends),
  );

/**
 * Level 1: a loop with station A on top and B below, two tracks across
 * the middle and one down the west side, crossing them. Train 1 waits at
 * A for B, train 2 at B for A, and both leave to the west: left alone
 * they run into each other on the west side.
 *
 * Each track across the middle turns a train round, so every train can
 * reach every station going either way. The trains start a tile apart
 * from their first switch, so their first choices come one after the
 * other.
 *
 *     . . . . . . . . .
 *     . ┌ ┬ ─ A A ─ ┐ .
 *     . │ │ . . . . │ .
 *     . ├ ┼ ─ ─ ─ ─ ┤ .
 *     . ├ ┼ ─ ─ ─ ─ ┤ .
 *     . └ ┴ ─ ─ B B ┘ .
 *     . . . . . . . . .
 */
const LEVEL_1: Level = {
  id: "1",
  name: "Two stations",
  cols: 9,
  rows: 7,
  stations: [
    { id: "A", name: "A", colour: "#4f8cff" },
    { id: "B", name: "B", colour: "#ff9f3d" },
  ],
  pieces: [
    curve(1, 1, "E", "S"),
    junction(2, 1, "E", "S"),
    straight(3, 1, "EW"),
    station(4, 1, "A", "EW", "N"),
    straight(6, 1, "EW"),
    curve(7, 1, "S", "W"),
    straight(1, 2, "NS"),
    straight(2, 2, "NS"),
    straight(7, 2, "NS"),
    junction(1, 3, "N", "E"),
    { kind: "crossing", at: at(2, 3) },
    ...run(3, 3, "EW", 4),
    junction(7, 3, "S", "W"),
    junction(1, 4, "S", "E"),
    { kind: "crossing", at: at(2, 4) },
    ...run(3, 4, "EW", 4),
    junction(7, 4, "N", "W"),
    curve(1, 5, "N", "E"),
    junction(2, 5, "E", "N"),
    straight(3, 5, "EW"),
    straight(4, 5, "EW"),
    station(5, 5, "B", "EW", "S"),
    curve(7, 5, "N", "W"),
  ],
  trains: [
    { id: "1", from: "A", target: "B", leaves: "W", cars: 0 },
    { id: "2", from: "B", target: "A", leaves: "W", cars: 0 },
  ],
};

/**
 * Level 2: three trains of three on a loop with a track down the middle,
 * a track across the east half, and a track inside the west from the
 * bottom up past C and across to the middle. C sits off the loop, so a
 * train bound for it must be switched in.
 *
 *     . . . . . . . . . . . . .
 *     . ┌ ─ A A ─ ─ ┬ ─ ─ ─ ┐ .
 *     . │ . . . . . │ . . . │ .
 *     . │ . . . . . │ . . . B .
 *     . │ . . ┌ ─ ─ ┤ . . . B .
 *     . │ . . C . . │ . . . │ .
 *     . │ . . C . . ├ ─ ─ ─ ┤ .
 *     . ├ ─ ─ ┤ . . │ . . . │ .
 *     . └ ─ ─ ┴ ─ ─ ┴ ─ ─ ─ ┘ .
 *     . . . . . . . . . . . . .
 */
const LEVEL_2: Level = {
  id: "2",
  name: "Three stations",
  cols: 13,
  rows: 10,
  stations: [
    { id: "A", name: "A", colour: "#4f8cff" },
    { id: "B", name: "B", colour: "#ff9f3d" },
    { id: "C", name: "C", colour: "#5fd38d" },
  ],
  pieces: [
    curve(1, 1, "E", "S"),
    straight(2, 1, "EW"),
    station(3, 1, "A", "EW", "N"),
    straight(5, 1, "EW"),
    straight(6, 1, "EW"),
    junction(7, 1, "E", "S"),
    ...run(8, 1, "EW", 3),
    curve(11, 1, "S", "W"),
    straight(1, 2, "NS"),
    straight(7, 2, "NS"),
    straight(11, 2, "NS"),
    straight(1, 3, "NS"),
    straight(7, 3, "NS"),
    station(11, 3, "B", "NS", "E"),
    straight(1, 4, "NS"),
    curve(4, 4, "E", "S"),
    straight(5, 4, "EW"),
    straight(6, 4, "EW"),
    junction(7, 4, "S", "W"),
    straight(1, 5, "NS"),
    station(4, 5, "C", "NS", "W"),
    straight(7, 5, "NS"),
    straight(11, 5, "NS"),
    straight(1, 6, "NS"),
    junction(7, 6, "N", "E"),
    ...run(8, 6, "EW", 3),
    junction(11, 6, "S", "W"),
    junction(1, 7, "N", "E"),
    straight(2, 7, "EW"),
    straight(3, 7, "EW"),
    junction(4, 7, "N", "W"),
    straight(7, 7, "NS"),
    straight(11, 7, "NS"),
    curve(1, 8, "N", "E"),
    straight(2, 8, "EW"),
    straight(3, 8, "EW"),
    junction(4, 8, "E", "N"),
    straight(5, 8, "EW"),
    straight(6, 8, "EW"),
    junction(7, 8, "E", "N"),
    ...run(8, 8, "EW", 3),
    curve(11, 8, "N", "W"),
  ],
  trains: [
    { id: "1", from: "A", target: "B", leaves: "W", cars: 2 },
    { id: "2", from: "B", target: "C", leaves: "N", cars: 2 },
    { id: "3", from: "C", target: "A", leaves: "N", cars: 2 },
  ],
};

/**
 * Level 3: five trains of three on an outer loop and an inner loop,
 * joined twice on top, twice below, once on the west and once on the
 * east. C sits on the inner loop; the trains start from 0.45 to 6.36
 * tiles from their first switch.
 *
 *     . . . . . . . . . . . . . . . . . .
 *     . ┌ ─ ─ ─ ─ ┬ ─ ─ ─ ─ ─ ┬ ─ A A ┐ .
 *     . E . . . . │ . . . . . │ . . . │ .
 *     . E . . ┌ ─ ┴ ─ ─ ─ ─ ─ ┴ ┐ . . │ .
 *     . ├ ─ ─ ┤ . . . . . . . . │ . . B .
 *     . │ . . C . . . . . . . . │ . . B .
 *     . │ . . C . . . . . . . . ├ ─ ─ ┤ .
 *     . │ . . ├ ─ ─ ─ ┬ ─ ─ ─ ─ ┘ . . │ .
 *     . │ . . │ . . . │ . . . . . . . │ .
 *     . └ ─ ─ ┴ ─ ─ ─ ┴ ─ ─ ─ D D ─ ─ ┘ .
 *     . . . . . . . . . . . . . . . . . .
 */
const LEVEL_3: Level = {
  id: "3",
  name: "Five stations",
  cols: 18,
  rows: 11,
  stations: [
    { id: "A", name: "A", colour: "#4f8cff" },
    { id: "B", name: "B", colour: "#ff9f3d" },
    { id: "C", name: "C", colour: "#5fd38d" },
    { id: "D", name: "D", colour: "#e05ad0" },
    { id: "E", name: "E", colour: "#f2e14e" },
  ],
  pieces: [
    curve(1, 1, "E", "S"),
    ...run(2, 1, "EW", 4),
    junction(6, 1, "W", "S"),
    ...run(7, 1, "EW", 5),
    junction(12, 1, "E", "S"),
    straight(13, 1, "EW"),
    station(14, 1, "A", "EW", "N"),
    curve(16, 1, "S", "W"),
    station(1, 2, "E", "NS", "W"),
    straight(6, 2, "NS"),
    straight(12, 2, "NS"),
    straight(16, 2, "NS"),
    curve(4, 3, "E", "S"),
    straight(5, 3, "EW"),
    junction(6, 3, "E", "N"),
    ...run(7, 3, "EW", 5),
    junction(12, 3, "W", "N"),
    curve(13, 3, "S", "W"),
    straight(16, 3, "NS"),
    junction(1, 4, "N", "E"),
    straight(2, 4, "EW"),
    straight(3, 4, "EW"),
    junction(4, 4, "S", "W"),
    straight(13, 4, "NS"),
    station(16, 4, "B", "NS", "E"),
    straight(1, 5, "NS"),
    station(4, 5, "C", "NS", "W"),
    straight(13, 5, "NS"),
    straight(1, 6, "NS"),
    junction(13, 6, "N", "E"),
    straight(14, 6, "EW"),
    straight(15, 6, "EW"),
    junction(16, 6, "N", "W"),
    straight(1, 7, "NS"),
    junction(4, 7, "N", "E"),
    ...run(5, 7, "EW", 3),
    junction(8, 7, "E", "S"),
    ...run(9, 7, "EW", 4),
    curve(13, 7, "N", "W"),
    straight(16, 7, "NS"),
    straight(1, 8, "NS"),
    straight(4, 8, "NS"),
    straight(8, 8, "NS"),
    straight(16, 8, "NS"),
    curve(1, 9, "N", "E"),
    straight(2, 9, "EW"),
    straight(3, 9, "EW"),
    junction(4, 9, "W", "N"),
    ...run(5, 9, "EW", 3),
    junction(8, 9, "E", "N"),
    ...run(9, 9, "EW", 3),
    station(12, 9, "D", "EW", "S"),
    straight(14, 9, "EW"),
    straight(15, 9, "EW"),
    curve(16, 9, "N", "W"),
  ],
  trains: [
    { id: "1", from: "A", target: "E", leaves: "W", cars: 2 },
    { id: "2", from: "B", target: "C", leaves: "N", cars: 2 },
    { id: "3", from: "C", target: "D", leaves: "N", cars: 2 },
    { id: "4", from: "D", target: "B", leaves: "W", cars: 2 },
    { id: "5", from: "E", target: "A", leaves: "N", cars: 2 },
  ],
};

/**
 * Level 4: five trains of three on a lopsided board. A loop round the
 * edge, cut away in the south-west, with A on top, B on the east side
 * and E below. A track steps down from the top to a track across the
 * middle; C is on a loop hanging off its west end, D on a track from the
 * east side to the bottom, and a short link joins D's track to E's.
 * The trains start from 0.45 to 12.80 tiles from their first switch.
 *
 *     . . . . . . . . . . . . . . . . . . . .
 *     . ┌ ─ ─ ─ A A ─ ─ ─ ─ ─ ┬ ─ ─ ─ ─ ┐ . .
 *     . │ . . . . . . . . . . │ . . . . │ . .
 *     . │ . . . . . . . . . . └ ┐ . . . │ . .
 *     . │ . . ┌ ─ ─ ┐ . . . . . └ ┐ . . B . .
 *     . ├ ─ ─ ┤ . . │ . . . . . . └ ┐ . B . .
 *     . │ . . │ . . └ ─ ┬ ─ ─ ─ ─ ─ ┴ ─ ┤ . .
 *     . │ . . │ . . . . │ . . . . . . . │ . .
 *     . │ . . └ ─ ─ C C ┤ . . . ┌ ─ ─ ─ ┘ . .
 *     . │ . . . . . . . │ . . . │ . . . . . .
 *     . └ ─ ─ ─ ┐ . . . └ ─ ┬ ─ ┴ D D ─ ─ ┐ .
 *     . . . . . │ . . . . . │ . . . . . . │ .
 *     . . . . . └ ─ ─ E E ─ ┴ ─ ─ ─ ─ ─ ─ ┘ .
 *     . . . . . . . . . . . . . . . . . . . .
 */
const LEVEL_4: Level = {
  id: "4",
  name: "Rush hour",
  cols: 20,
  rows: 14,
  stations: [
    { id: "A", name: "A", colour: "#4f8cff" },
    { id: "B", name: "B", colour: "#ff9f3d" },
    { id: "C", name: "C", colour: "#5fd38d" },
    { id: "D", name: "D", colour: "#e05ad0" },
    { id: "E", name: "E", colour: "#f2e14e" },
  ],
  pieces: [
    curve(1, 1, "E", "S"),
    ...run(2, 1, "EW", 3),
    station(5, 1, "A", "EW", "N"),
    ...run(7, 1, "EW", 5),
    junction(12, 1, "E", "S"),
    ...run(13, 1, "EW", 4),
    curve(17, 1, "S", "W"),
    straight(1, 2, "NS"),
    straight(12, 2, "NS"),
    straight(17, 2, "NS"),
    straight(1, 3, "NS"),
    curve(12, 3, "N", "E"),
    curve(13, 3, "S", "W"),
    straight(17, 3, "NS"),
    straight(1, 4, "NS"),
    curve(4, 4, "E", "S"),
    straight(5, 4, "EW"),
    straight(6, 4, "EW"),
    curve(7, 4, "S", "W"),
    curve(13, 4, "N", "E"),
    curve(14, 4, "S", "W"),
    station(17, 4, "B", "NS", "E"),
    junction(1, 5, "N", "E"),
    straight(2, 5, "EW"),
    straight(3, 5, "EW"),
    junction(4, 5, "S", "W"),
    straight(7, 5, "NS"),
    curve(14, 5, "N", "E"),
    curve(15, 5, "S", "W"),
    straight(1, 6, "NS"),
    straight(4, 6, "NS"),
    curve(7, 6, "N", "E"),
    straight(8, 6, "EW"),
    junction(9, 6, "E", "S"),
    ...run(10, 6, "EW", 5),
    junction(15, 6, "W", "N"),
    straight(16, 6, "EW"),
    junction(17, 6, "N", "W"),
    straight(1, 7, "NS"),
    straight(4, 7, "NS"),
    straight(9, 7, "NS"),
    straight(17, 7, "NS"),
    straight(1, 8, "NS"),
    curve(4, 8, "N", "E"),
    straight(5, 8, "EW"),
    straight(6, 8, "EW"),
    station(7, 8, "C", "EW", "S"),
    junction(9, 8, "S", "W"),
    curve(13, 8, "E", "S"),
    ...run(14, 8, "EW", 3),
    curve(17, 8, "N", "W"),
    straight(1, 9, "NS"),
    straight(9, 9, "NS"),
    straight(13, 9, "NS"),
    curve(1, 10, "N", "E"),
    ...run(2, 10, "EW", 3),
    curve(5, 10, "S", "W"),
    curve(9, 10, "N", "E"),
    straight(10, 10, "EW"),
    junction(11, 10, "W", "S"),
    straight(12, 10, "EW"),
    junction(13, 10, "E", "N"),
    station(14, 10, "D", "EW", "N"),
    straight(16, 10, "EW"),
    straight(17, 10, "EW"),
    curve(18, 10, "S", "W"),
    straight(5, 11, "NS"),
    straight(11, 11, "NS"),
    straight(18, 11, "NS"),
    curve(5, 12, "N", "E"),
    straight(6, 12, "EW"),
    straight(7, 12, "EW"),
    station(8, 12, "E", "EW", "S"),
    straight(10, 12, "EW"),
    junction(11, 12, "E", "N"),
    ...run(12, 12, "EW", 6),
    curve(18, 12, "N", "W"),
  ],
  trains: [
    { id: "1", from: "A", target: "D", leaves: "W", cars: 2 },
    { id: "2", from: "B", target: "A", leaves: "S", cars: 2 },
    { id: "3", from: "C", target: "E", leaves: "W", cars: 2 },
    { id: "4", from: "D", target: "B", leaves: "E", cars: 2 },
    { id: "5", from: "E", target: "C", leaves: "W", cars: 2 },
  ],
};

export const LEVELS: readonly Level[] = [LEVEL_1, LEVEL_2, LEVEL_3, LEVEL_4];
