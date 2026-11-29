import { SPEAR_WALL_HIT } from "@jforge/rules/core";
import { landHit } from "./closeRanks";
import { expectedDamage, physicalHit } from "./damage";
import { isPetrified } from "./petrify";
import { wallBearerAt } from "./spearWall";
import { isAlive } from "./stats";
import { isHidden } from "./stealth";
import type { BattleEvent, BattleState, Position, Unit } from "./types";

// A Spear Wall's free hit (see spearWall.ts): an enemy that steps or
// charges into the wall's reach takes a spear hit at SPEAR_WALL_HIT from
// its bearer as it arrives, before it does anything else. Being pushed or
// pulled there, a blink, a teleport or a rescue don't count; a hidden
// mover slips past, and a bearer turned to stone doesn't strike.

/** The bearer that would strike `mover` arriving at `at`, if any. */
function striker(state: BattleState, mover: Unit, at: Position): Unit | null {
  if (!isAlive(mover) || mover.obstacle || isHidden(mover)) return null;
  const bearer = wallBearerAt(state, mover, at);
  return bearer && !isPetrified(bearer) ? bearer : null;
}

/** Strikes `mover`, which has just stepped or charged, if it walked into a wall. */
export function spearMover(
  state: BattleState,
  mover: Unit,
  events: BattleEvent[],
): void {
  const bearer = striker(state, mover, mover.position);
  if (!bearer) return;
  events.push({ type: "speared", unitId: mover.id, byId: bearer.id });
  const hit = physicalHit(state, bearer, mover, SPEAR_WALL_HIT);
  landHit(state, bearer, mover, hit, events);
}

/**
 * The damage `mover` expects from a wall's free hit if it stepped or
 * charged to `at`, without the random spread: 0 if no wall would strike.
 */
export function expectedSpearing(
  state: BattleState,
  mover: Unit,
  at: Position,
): number {
  const bearer = striker(state, mover, at);
  if (!bearer) return 0;
  const moved = { ...mover, position: { ...at } };
  return expectedDamage(
    bearer,
    moved,
    "physical",
    SPEAR_WALL_HIT,
    bearer.weapon.damageType,
  );
}
