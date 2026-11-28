import { unitAt } from "./grid";
import { isAlive } from "./stats";
import type { BattleState, Unit } from "./types";

// Arc Slash (Spellblade): a strike that jumps on to the enemy with the
// least HP among the eight cells around its target (ties: the lowest
// id). Obstacles don't draw it.

/** The unit a strike on `target` jumps to, or undefined if none. */
export function chainTarget(
  state: BattleState,
  target: Unit,
): Unit | undefined {
  const { col, row } = target.position;
  let best: Unit | undefined;
  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (dc === 0 && dr === 0) continue;
      const u = unitAt(state, {
        side: target.side,
        col: col + dc,
        row: row + dr,
      });
      if (!u || !isAlive(u) || u.obstacle) continue;
      if (!best || u.hp < best.hp || (u.hp === best.hp && u.id < best.id)) {
        best = u;
      }
    }
  }
  return best;
}
