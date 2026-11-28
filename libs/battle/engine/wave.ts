import { WAVE_FADE } from "@jforge/rules/core";
import { cellAtDepth, cellOf, depthOf } from "./grid";
import type { Cell, Unit } from "./types";

// A wave (the Eldritch Knight's Umbral Sweep) rolls forward from its
// caster: three columns wide, from the row in front of it to the far
// enemy row, over friend and foe. Each row it passes takes WAVE_FADE of
// the row before.

/** Which way is forward for `side` on the battlefield's depth. */
const forward = (unit: Unit) => (unit.side === "player" ? -1 : 1);

/** How many rows ahead of `unit` `cell` lies: 1 for the row in front. */
function rowsAhead(unit: Unit, cell: Cell): number {
  return (depthOf(cell) - depthOf(cellOf(unit))) * forward(unit);
}

/**
 * The cells `unit`'s wave covers: its column and both neighbours in every
 * row in front of it, its own side's first, to the far enemy row.
 */
export function waveCells(unit: Unit): Cell[] {
  const cells: Cell[] = [];
  const from = depthOf(cellOf(unit));
  for (let ahead = 1; ; ahead++) {
    const depth = from + ahead * forward(unit);
    if (cellAtDepth(depth, 0) === null) return cells;
    for (const col of [-1, 0, 1].map((d) => unit.position.col + d)) {
      const cell = cellAtDepth(depth, col);
      if (cell) cells.push(cell);
    }
  }
}

/** The share of a wave's power that reaches `target`: 1 on its first row. */
export function waveFactor(unit: Unit, target: Unit): number {
  return WAVE_FADE ** Math.max(0, rowsAhead(unit, cellOf(target)) - 1);
}
