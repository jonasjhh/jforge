// Locomotion's levels. They are this game's own content and stay here:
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
    {
      kind: "station",
      at: at(2, 1),
      station: "A",
      along: "EW",
      platform: "N",
    },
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
    {
      kind: "station",
      at: at(3, 5),
      station: "B",
      along: "EW",
      platform: "S",
    },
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

export const LEVELS: readonly Level[] = [LEVEL_1];
