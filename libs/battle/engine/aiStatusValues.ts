import { resistance } from "./damage";
import { statusAmount } from "./status";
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
  const perTick = statusAmount(unit, target, status);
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

/**
 * Share of a ground's ticks the AI expects a foe to stand in it: some step
 * out, and the rest may move on.
 */
export const GROUND_STAY = 0.6;

/** A ground's damage per tick on `victim`, after its resistance. */
function groundHit(amount: number, def: StatusDef, victim: Unit): number {
  const multiplier = def.damageType ? resistance(victim, def.damageType) : 1;
  return amount * multiplier;
}

/**
 * Laying `unit`'s ground `skillId` under `victim`: its damage over time, as
 * long as the victim is expected to stand in it. Nothing if that ground
 * already burns under it.
 */
export function groundValue(
  state: BattleState,
  p: TargetingProfile,
  unit: Unit,
  skillId: string,
  victim: Unit,
  def: StatusDef,
): number {
  const burning = state.grounds.some(
    (g) =>
      g.casterId === unit.id &&
      g.id === skillId &&
      g.side === victim.side &&
      g.row === victim.position.row,
  );
  if (burning) return 0;
  const amount = Math.max(
    1,
    Math.round(def.power * effectiveStat(unit, def.stat)),
  );
  const total = groundHit(amount, def, victim) * def.ticks;
  return OVER_TIME * GROUND_STAY * hitValue(p, unit, victim, total);
}

/**
 * What putting out `unit`'s burning ground `skillId` gives up: its ticks
 * left on the foes standing in it now. A new cast of the skill does that.
 */
export function groundLoss(
  state: BattleState,
  p: TargetingProfile,
  unit: Unit,
  skillId: string,
  def: StatusDef,
): number {
  const old = state.grounds.find(
    (g) => g.casterId === unit.id && g.id === skillId,
  );
  if (!old) return 0;
  let loss = 0;
  for (const victim of state.units) {
    if (!isAlive(victim) || victim.obstacle || victim.side === unit.side) {
      continue;
    }
    if (victim.side !== old.side || victim.position.row !== old.row) continue;
    const total = groundHit(old.amount, def, victim) * old.ticksLeft;
    loss += OVER_TIME * GROUND_STAY * hitValue(p, unit, victim, total);
  }
  return loss;
}

/**
 * Raising a Spear Wall is worth SUPPORT_VALUE for each enemy melee
 * fighter in the columns it faces, up to twice that; nothing with none.
 */
export function spearWallValue(state: BattleState, bearer: Unit): number {
  if (bearer.statuses.some((s) => s.effect === "spearWall")) return 0;
  const faced = state.units.filter(
    (u) =>
      u.side !== bearer.side &&
      isAlive(u) &&
      !u.obstacle &&
      u.weapon.kind === "melee" &&
      Math.abs(u.position.col - bearer.position.col) <= 1,
  ).length;
  return Math.min(2, faced) * SUPPORT_VALUE;
}

/**
 * Setting spears is worth SUPPORT_VALUE for each enemy melee fighter in
 * the columns it faces, up to twice that; nothing with none or with the
 * spears already set.
 */
export function setSpearsValue(state: BattleState, bearer: Unit): number {
  if (bearer.statuses.some((s) => s.effect === "setSpears")) return 0;
  const faced = state.units.filter(
    (u) =>
      u.side !== bearer.side &&
      isAlive(u) &&
      !u.obstacle &&
      u.weapon.kind === "melee" &&
      Math.abs(u.position.col - bearer.position.col) <= 1,
  ).length;
  return Math.min(2, faced) * SUPPORT_VALUE;
}

/**
 * Parrying is worth SUPPORT_VALUE if an enemy melee fighter faces the
 * bearer's column or either neighbour; nothing with none, or with a
 * Parry already up.
 */
export function parryValue(state: BattleState, bearer: Unit): number {
  if (bearer.statuses.some((s) => s.effect === "parry")) return 0;
  const faced = state.units.some(
    (u) =>
      u.side !== bearer.side &&
      isAlive(u) &&
      !u.obstacle &&
      u.weapon.kind === "melee" &&
      Math.abs(u.position.col - bearer.position.col) <= 1,
  );
  return faced ? SUPPORT_VALUE : 0;
}

/**
 * Closing ranks is worth what guarding the frailest ally next to the
 * holder is, as guardValue counts it; nothing with no ally next to it.
 */
export function closeRanksValue(state: BattleState, holder: Unit): number {
  if (holder.statuses.some((s) => s.effect === "closeRanks")) return 0;
  const health = holder.hp / holder.base.maxHp;
  let best = 0;
  for (const ally of state.units) {
    if (ally === holder || ally.side !== holder.side || !isAlive(ally)) {
      continue;
    }
    if (ally.obstacle) continue;
    const steps =
      Math.abs(ally.position.col - holder.position.col) +
      Math.abs(ally.position.row - holder.position.row);
    if (steps !== 1) continue;
    // Even a sturdy neighbour is spared some blows.
    const worth = 2 * SUPPORT_VALUE * frailer(ally, holder) * health;
    best = Math.max(best, SUPPORT_VALUE / 2, worth);
  }
  return best;
}
