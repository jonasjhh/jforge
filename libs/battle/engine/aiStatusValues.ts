import { resistance } from "./damage";
import { blastCells } from "./bomb";
import { cellOf, unitAt } from "./grid";
import { effectiveStat, isAlive } from "./stats";
import type { BattleState, StatusDef, TargetingProfile, Unit } from "./types";

import {
  SUPPORT_VALUE,
  OVER_TIME,
  SUMMON_VALUE,
  hitValue,
  healValue,
  frailer,
} from "./aiValues";
// What a status put on a unit is worth to the AI: over time, a bomb, a
// taunt, a guard, and giving up a summon.

export function statusValue(
  p: TargetingProfile,
  unit: Unit,
  target: Unit,
  status: StatusDef,
  friend: boolean,
): number {
  // Refreshing a running status adds little; the AI leaves it be.
  if (target.statuses.some((s) => s.id === status.id)) return 0;
  const perTick = Math.max(
    1,
    Math.round(status.power * effectiveStat(unit, status.stat)),
  );
  const total = perTick * status.ticks;
  const sign = friend ? 1 : -1;
  if (status.effect === "damage") {
    const multiplier = status.damageType
      ? resistance(target, status.damageType)
      : 1;
    return -sign * OVER_TIME * hitValue(p, unit, target, total * multiplier);
  }
  if (status.effect === "heal") {
    return sign * OVER_TIME * healValue(target, total);
  }
  // Shield, lifeline, stealth: helpful on the side it's meant for.
  return (status.harmful ? -sign : sign) * SUPPORT_VALUE;
}

/**
 * A bomb is worth the damage its blast would do to everyone now around the
 * carrier, as damage over time is. Nothing on a unit already carrying one.
 */
export function bombValue(
  state: BattleState,
  p: TargetingProfile,
  unit: Unit,
  carrier: Unit,
  status: StatusDef,
): number {
  if (carrier.statuses.some((s) => s.effect === "bomb")) return 0;
  const amount = Math.max(
    1,
    Math.round(status.power * effectiveStat(unit, status.stat)),
  );
  const type = status.damageType ?? "arcane";
  let value = 0;
  for (const cell of blastCells(cellOf(carrier))) {
    const victim = unitAt(state, cell);
    if (!victim || !isAlive(victim)) continue;
    value += hitValue(p, unit, victim, amount * resistance(victim, type));
  }
  return OVER_TIME * value;
}

/**
 * Giving up a summon is worth the healing its HP gives the caster and the
 * boost (unless it is already on), less the summon, which counts for as
 * much of SUMMON_VALUE as it has HP left.
 */
export function sacrificeValue(
  caster: Unit,
  summoned: Unit,
  boost: string,
): number {
  const share = summoned.hp / summoned.base.maxHp;
  const boosted = caster.modifiers.some((m) => m.source === boost);
  return (
    healValue(caster, summoned.hp) +
    (boosted ? 0 : SUPPORT_VALUE) -
    SUMMON_VALUE * share
  );
}

/**
 * Drawing the enemies' attacks is worth as much as the allies it shields
 * are frail next to the taunter: nothing alone, little for a hurt taunter.
 */
export function tauntValue(state: BattleState, taunter: Unit): number {
  if (taunter.statuses.some((s) => s.effect === "taunt")) return 0;
  const allies = state.units.filter(
    (u) =>
      u.side === taunter.side &&
      u.id !== taunter.id &&
      !u.obstacle &&
      isAlive(u),
  );
  if (allies.length === 0) return 0;
  const health = taunter.hp / taunter.base.maxHp;
  return SUPPORT_VALUE * health;
}

/**
 * Standing guard over an ally is worth as much as the ally is frailer than
 * the guardian, and less the more the guardian is hurt. Nothing for an
 * ally already guarded.
 */
export function guardValue(guardian: Unit, ally: Unit): number {
  if (ally.statuses.some((s) => s.effect === "guard")) return 0;
  const health = guardian.hp / guardian.base.maxHp;
  return 2 * SUPPORT_VALUE * frailer(ally, guardian) * health;
}
