import { SET_SPEARS_HIT } from "@jforge/rules/core";
import { landHit } from "./closeRanks";
import { physicalHit } from "./damage";
import { isPetrified } from "./petrify";
import { effectiveStat, isAlive } from "./stats";
import type { BattleEvent, BattleState, Unit } from "./types";

// Set Spears (the Phalanx): a `setSpears` status on its bearer. While the
// bearer stands, an enemy with a melee weapon that hits a unit in the
// bearer's row, in the bearer's column or either neighbour, takes a
// spear thrust back from the bearer at SET_SPEARS_HIT, once per attack,
// after the attack. A bearer turned to stone doesn't thrust.

/**
 * The bearer of Set Spears that would answer `attacker` hitting `target`:
 * an ally of the target in its row facing the attacker's column, the
 * strongest if several. Null for a ranged attacker or none.
 */
export function spearsAgainst(
  state: BattleState,
  attacker: Unit,
  target: Unit,
): Unit | null {
  if (attacker.weapon.kind !== "melee" || attacker.side === target.side) {
    return null;
  }
  let best: Unit | null = null;
  for (const u of state.units) {
    if (
      u.side !== target.side ||
      u.position.row !== target.position.row ||
      Math.abs(u.position.col - attacker.position.col) > 1 ||
      !isAlive(u) ||
      isPetrified(u) ||
      !u.statuses.some((s) => s.effect === "setSpears")
    ) {
      continue;
    }
    if (!best || effectiveStat(u, "attack") > effectiveStat(best, "attack")) {
      best = u;
    }
  }
  return best;
}

/** The thrust `bearer` answers `attacker` with, if both still stand. */
export function thrustBack(
  state: BattleState,
  bearer: Unit | null,
  attacker: Unit,
  events: BattleEvent[],
): void {
  if (!bearer || !isAlive(bearer) || !isAlive(attacker) || attacker.obstacle) {
    return;
  }
  events.push({ type: "speared", unitId: attacker.id, byId: bearer.id });
  const hit = physicalHit(state, bearer, attacker, SET_SPEARS_HIT);
  landHit(state, bearer, attacker, hit, events);
}
