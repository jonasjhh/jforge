import { isAlive, statusOf } from "./stats";
import type { BattleState, Unit } from "./types";

/**
 * The unit guarding `target` from `attacker`: the living ally that put a
 * cover status on it (the Phalanx's Cover). Null for an attacker on the
 * target's own side, or when no one covers it.
 */
export function guardianOf(
  state: BattleState,
  attacker: Unit,
  target: Unit,
): Unit | null {
  if (attacker.side === target.side) return null;
  const cover = statusOf(target, "cover");
  if (!cover) return null;
  const guardian = state.units.find((u) => u.id === cover.sourceId);
  return guardian &&
    guardian !== target &&
    guardian.side === target.side &&
    isAlive(guardian)
    ? guardian
    : null;
}

/**
 * Who a single-target hit from `attacker` aimed at `target` lands on: its
 * guardian if it has one, else the target itself.
 */
export function hitVictim(
  state: BattleState,
  attacker: Unit,
  target: Unit,
): Unit {
  return guardianOf(state, attacker, target) ?? target;
}
