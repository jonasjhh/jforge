import { CLOSE_RANKS_SHARE } from "@jforge/rules/core";
import { applyDamage, type Hit } from "./damage";
import { isAlive } from "./stats";
import type { BattleEvent, BattleState, Unit } from "./types";

// Close Ranks (the Spearman): a `closeRanks` status on its holder. While
// the holder stands, CLOSE_RANKS_SHARE of each melee hit an enemy lands on
// an ally next to it (one cell across or along), worked out against the
// ally's defence, comes off the holder instead.

/** Whether `a` and `b` stand next to each other on one side. */
function nextTo(a: Unit, b: Unit): boolean {
  if (a.side !== b.side) return false;
  const steps =
    Math.abs(a.position.col - b.position.col) +
    Math.abs(a.position.row - b.position.row);
  return steps === 1;
}

/**
 * The ally that takes part of a melee hit from `attacker` on `target`: a
 * living unit next to the target with Close Ranks up. Null for a ranged
 * attacker or one on the target's side.
 */
export function rankCloser(
  state: BattleState,
  attacker: Unit,
  target: Unit,
): Unit | null {
  if (attacker.weapon.kind !== "melee" || attacker.side === target.side) {
    return null;
  }
  return (
    state.units.find(
      (u) =>
        u !== target &&
        isAlive(u) &&
        nextTo(u, target) &&
        u.statuses.some((s) => s.effect === "closeRanks"),
    ) ?? null
  );
}

/**
 * Lands a weapon hit from `attacker` on `target`. A melee hit (`melee`)
 * on an ally of a unit with Close Ranks is split: the holder takes its
 * share, the target the rest. Returns what the target suffered.
 */
export function landHit(
  state: BattleState,
  attacker: Unit,
  target: Unit,
  hit: Hit,
  events: BattleEvent[],
  melee = true,
): ReturnType<typeof applyDamage> {
  const closer = melee ? rankCloser(state, attacker, target) : null;
  const shared = closer ? Math.floor(hit.amount * CLOSE_RANKS_SHARE) : 0;
  if (!closer || shared <= 0) return applyDamage(state, target, hit, events);
  events.push({ type: "shared", unitId: target.id, byId: closer.id });
  const suffered = applyDamage(
    state,
    target,
    { ...hit, amount: hit.amount - shared },
    events,
  );
  applyDamage(state, closer, { ...hit, amount: shared }, events);
  return suffered;
}
