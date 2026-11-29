import { SPEAR_WALL_TAKEN } from "@jforge/rules/core";
import { effectiveStat, isAlive } from "./stats";
import type { BattleState, Position, Unit } from "./types";

// Spear Wall (the Spearman): a `spearWall` status on its bearer. While the
// bearer stands, it covers the enemy columns its spear faces (its own and
// both neighbours). Enemies in the front row there deal its row
// SPEAR_WALL_TAKEN melee damage; an enemy that steps or charges into, or
// within, the front and middle rows there takes a free hit (spearHit.ts).

/** Whether `bearer` is holding up a Spear Wall. */
function holdsWall(bearer: Unit): boolean {
  return (
    isAlive(bearer) && bearer.statuses.some((s) => s.effect === "spearWall")
  );
}

/** Whether a wall held by `bearer` faces the enemy column `col`. */
function facesColumn(bearer: Unit, col: number): boolean {
  return Math.abs(bearer.position.col - col) <= 1;
}

/**
 * The melee damage `attacker` deals `target`, times, for a Spear Wall on
 * the target's side: SPEAR_WALL_TAKEN when the attacker stands in the
 * front row facing a wall whose bearer shares the target's row, else 1.
 * Walls don't stack.
 */
export function spearWallFactor(
  state: BattleState,
  attacker: Unit,
  target: Unit,
): number {
  if (attacker.weapon.kind !== "melee" || attacker.side === target.side) {
    return 1;
  }
  if (attacker.position.row !== 0) return 1;
  const walled = state.units.some(
    (u) =>
      u.side === target.side &&
      u.position.row === target.position.row &&
      holdsWall(u) &&
      facesColumn(u, attacker.position.col),
  );
  return walled ? SPEAR_WALL_TAKEN : 1;
}

/**
 * The bearer whose wall `mover` would walk into at `at`: an enemy of the
 * mover holding a Spear Wall that faces the column, with the cell in the
 * front or middle row. The strongest one if several do; null if none.
 */
export function wallBearerAt(
  state: BattleState,
  mover: Unit,
  at: Position,
): Unit | null {
  if (at.row > 1) return null;
  let best: Unit | null = null;
  for (const u of state.units) {
    if (u.side === mover.side || !holdsWall(u) || !facesColumn(u, at.col)) {
      continue;
    }
    if (!best || effectiveStat(u, "attack") > effectiveStat(best, "attack")) {
      best = u;
    }
  }
  return best;
}
