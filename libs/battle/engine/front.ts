import { isAlive } from "./stats";
import type { BattleState, Position, Unit } from "./types";

/**
 * Whether `unit`, standing at `at` (its own cell by default), would be the
 * frontmost unit in its column: no other living unit of its side, boulders
 * included, stands in front of it there.
 */
export function frontmostAt(
  state: BattleState,
  unit: Unit,
  at: Position = unit.position,
): boolean {
  return !state.units.some(
    (u) =>
      u !== unit &&
      u.side === unit.side &&
      isAlive(u) &&
      u.position.col === at.col &&
      u.position.row < at.row,
  );
}
