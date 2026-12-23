import { applyDamage, magicalHit } from "./damage";
import { isAlive, statusOf } from "./stats";
import type { BattleEvent, BattleState, Unit } from "./types";

// Arcane Edge (the Enchanter): an `arcaneEdge` status on its bearer, whose
// amount comes from the caster's magic. Each attack or strike of the
// bearer's that lands deals that much arcane damage besides, against the
// target's spirit: once per target, however many weapons or hits land.
// Blocked, parried and mirrored blows add nothing, nor do executions,
// ripostes, free hits and the jump of a chain. What it is expected to add
// is in damage.ts (expectedEdge), with the other expectations.

/** The Arcane Edge of `bearer`, whose weapon dealt `dealt` to `target`. */
export function edgeOnHit(
  state: BattleState,
  bearer: Unit,
  target: Unit,
  dealt: number,
  events: BattleEvent[],
): void {
  const edge = statusOf(bearer, "arcaneEdge");
  if (!edge || dealt <= 0 || !isAlive(target)) return;
  const hit = magicalHit(state, bearer, target, edge.amount, "arcane", true);
  applyDamage(state, target, hit, events);
}
