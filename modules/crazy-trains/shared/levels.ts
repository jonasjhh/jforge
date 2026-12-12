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
 * Level 1: a loop with station A on top and B below, a track across the
 * middle and one down it, crossing in the middle. Train 1 waits at A for
 * B, train 2 at B for A, and both leave to the east: left alone they meet
 * head on, on the east side.
 *
 * The middle track turns a train going round anticlockwise to clockwise;
 * the one down the middle turns it back. So every train can reach every
 * track, going either way.
 *
 *     . . . . . . . . .
 *     . ┌ A A ─ ┬ ─ ┐ .      ┬ (5,1): on east, or down the middle
 *     . │ . . . │ . │ .
 *     . ├ ─ ─ ─ ┼ ─ ┤ .      ├ (1,3) and ┤ (7,3): across the middle
 *     . │ . . . │ . │ .
 *     . └ ─ B B ┴ ─ ┘ .      ┴ (5,5): on west, or up the middle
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
    // Top: A, then on to the junction down the middle.
    curve(1, 1, "E", "S"),
    station(2, 1, "A", "EW", "N"),
    straight(4, 1, "EW"),
    junction(5, 1, "W", "S"),
    straight(6, 1, "EW"),
    curve(7, 1, "W", "S"),
    // East side.
    straight(7, 2, "NS"),
    junction(7, 3, "S", "W"),
    straight(7, 4, "NS"),
    curve(7, 5, "N", "W"),
    // Bottom: B, and the junction up the middle.
    straight(6, 5, "EW"),
    junction(5, 5, "E", "N"),
    station(3, 5, "B", "EW", "S"),
    straight(2, 5, "EW"),
    curve(1, 5, "N", "E"),
    // West side.
    straight(1, 4, "NS"),
    junction(1, 3, "N", "E"),
    straight(1, 2, "NS"),
    // Across the middle, and down it.
    straight(2, 3, "EW"),
    straight(3, 3, "EW"),
    straight(4, 3, "EW"),
    { kind: "crossing", at: at(5, 3) },
    straight(6, 3, "EW"),
    straight(5, 2, "NS"),
    straight(5, 4, "NS"),
  ],
  trains: [
    { id: "1", from: "A", target: "B", leaves: "E", cars: 0 },
    { id: "2", from: "B", target: "A", leaves: "E", cars: 0 },
  ],
};

/**
 * Level 2: five stations on a loop, three tracks across it (rows 4, and
 * columns 4, 7 and 10) and every kind of switch. Every train is a
 * locomotive and two cars, and all five leave at once.
 *
 *     . . . . . . . . . . . . . . . .
 *     . ┌ A A ┬ ─ ─ ┬ ─ ─ Y B B ─ ┐ .   Y (10,1): a wye, down col 10 to
 *     . │ . . │ . . │ . . │ . . . │ .     the west or the east
 *     . │ . . │ . . │ . . │ . . . │ .
 *     . ├ ─ ─ ┼ ─ ─ S ─ ─ 3 ─ ─ ─ ┤ .   S (7,4): a slip; 3 (10,4): a
 *     . │ . . │ . . │ . . │ . . . │ .     three-way; ┼ (4,4): a crossing
 *     . E . . │ . . │ . . │ . . . │ .
 *     . E . . │ . . │ . . │ . . . │ .
 *     . └ ─ ─ ┴ C C ┴ ─ ─ ┬ D D ─ ┘ .
 *     . . . . . . . . . . . . . . . .
 */
const LEVEL_2: Level = {
  id: "2",
  name: "Five stations",
  cols: 16,
  rows: 10,
  stations: [
    { id: "A", name: "A", colour: "#4f8cff" },
    { id: "B", name: "B", colour: "#ff9f3d" },
    { id: "C", name: "C", colour: "#5fd38d" },
    { id: "D", name: "D", colour: "#e05ad0" },
    { id: "E", name: "E", colour: "#f2e14e" },
  ],
  pieces: [
    // Top.
    curve(1, 1, "E", "S"),
    station(2, 1, "A", "EW", "N"),
    junction(4, 1, "W", "S"),
    ...run(5, 1, "EW", 2),
    junction(7, 1, "W", "S"),
    ...run(8, 1, "EW", 2),
    { kind: "wye", at: at(10, 1), stem: "S" },
    station(11, 1, "B", "EW", "N"),
    straight(13, 1, "EW"),
    curve(14, 1, "W", "S"),
    // East.
    ...run(14, 2, "NS", 2),
    junction(14, 4, "S", "W"),
    ...run(14, 5, "NS", 3),
    curve(14, 8, "N", "W"),
    // Bottom.
    straight(13, 8, "EW"),
    station(11, 8, "D", "EW", "S"),
    junction(10, 8, "W", "N"),
    ...run(8, 8, "EW", 2),
    junction(7, 8, "E", "N"),
    station(5, 8, "C", "EW", "S"),
    junction(4, 8, "E", "N"),
    ...run(2, 8, "EW", 2),
    curve(1, 8, "N", "E"),
    // West.
    station(1, 6, "E", "NS", "W"),
    straight(1, 5, "NS"),
    junction(1, 4, "N", "E"),
    ...run(1, 2, "NS", 2),
    // Across, row 4.
    ...run(2, 4, "EW", 2),
    { kind: "crossing", at: at(4, 4) },
    ...run(5, 4, "EW", 2),
    { kind: "slip", at: at(7, 4), turn: ["W", "N"] },
    ...run(8, 4, "EW", 2),
    { kind: "threeway", at: at(10, 4), stem: "E" },
    ...run(11, 4, "EW", 3),
    // Down columns 4, 7 and 10.
    ...run(4, 2, "NS", 2),
    ...run(4, 5, "NS", 3),
    ...run(7, 2, "NS", 2),
    ...run(7, 5, "NS", 3),
    ...run(10, 2, "NS", 2),
    ...run(10, 5, "NS", 3),
  ],
  trains: [
    { id: "1", from: "A", target: "D", leaves: "E", cars: 2 },
    { id: "2", from: "B", target: "C", leaves: "E", cars: 2 },
    { id: "3", from: "C", target: "E", leaves: "W", cars: 2 },
    { id: "4", from: "D", target: "B", leaves: "W", cars: 2 },
    { id: "5", from: "E", target: "A", leaves: "N", cars: 2 },
  ],
};

export const LEVELS: readonly Level[] = [LEVEL_1, LEVEL_2];
