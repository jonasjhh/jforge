import { passDamage, splitDamage } from "./soulLink";
import {
  knockOutIfDown,
  reportDefences,
  resistance,
  sufferDamage,
} from "./damage";
import { effectiveStat, isAlive } from "./stats";
import type {
  BattleEvent,
  BattleState,
  Cell,
  Ground,
  SkillEffect,
  Unit,
} from "./types";

// Lasting effects on the ground (Firewall): a row of one side that hurts
// whoever stands there at each tick, whoever walks in later too. One per
// caster and skill; it burns on after its caster falls.

// Float tolerance for "a tick is due".
const EPSILON = 1e-9;

/**
 * Lays `effect`'s ground on the row of `cell`, putting out the one the
 * caster laid with the same skill before. Its amount is the caster's now.
 */
export function layGround(
  state: BattleState,
  caster: Unit,
  skillId: string,
  effect: Extract<SkillEffect, { type: "ground" }>,
  cell: Cell,
  events: BattleEvent[],
): void {
  const old = state.grounds.find(
    (g) => g.casterId === caster.id && g.id === skillId,
  );
  if (old) expire(state, old, events);
  const def = effect.ground;
  const ground: Ground = {
    id: skillId,
    name: def.name,
    casterId: caster.id,
    side: cell.side,
    row: cell.row,
    ...(def.damageType ? { damageType: def.damageType } : {}),
    amount: Math.max(
      1,
      Math.round(def.power * effectiveStat(caster, def.stat)),
    ),
    interval: def.interval,
    nextTickAt: state.time + def.interval,
    ticksLeft: def.ticks,
  };
  state.grounds.push(ground);
  events.push({
    type: "groundLaid",
    casterId: caster.id,
    groundId: ground.id,
    name: ground.name,
    side: ground.side,
    row: ground.row,
    amount: ground.amount,
  });
}

/** The grounds burning under `unit` where it stands now. */
export function groundsUnder(state: BattleState, unit: Unit): Ground[] {
  return state.grounds.filter(
    (g) => g.side === unit.side && g.row === unit.position.row,
  );
}

/** Game time until the next ground tick. Infinity if there is none. */
export function timeToNextGroundTick(state: BattleState): number {
  let next = Infinity;
  for (const g of state.grounds) {
    next = Math.min(next, g.nextTickAt - state.time);
  }
  return next;
}

/** Runs every ground tick that is due now. Returns true if any ran. */
export function runGroundTicks(
  state: BattleState,
  events: BattleEvent[],
): boolean {
  let ran = false;
  for (const ground of [...state.grounds]) {
    if (ground.nextTickAt > state.time + EPSILON) continue;
    ran = true;
    burn(state, ground, events);
    ground.ticksLeft -= 1;
    if (ground.ticksLeft <= 0) expire(state, ground, events);
    else ground.nextTickAt += ground.interval;
  }
  return ran;
}

/** One tick: everyone standing on the ground takes its damage. */
function burn(state: BattleState, ground: Ground, events: BattleEvent[]) {
  const standing = state.units.filter(
    (u) =>
      isAlive(u) && u.side === ground.side && u.position.row === ground.row,
  );
  for (const unit of standing) {
    // A Soul Link may have felled it on another's tick.
    if (!isAlive(unit)) continue;
    const multiplier = ground.damageType
      ? resistance(unit, ground.damageType)
      : 1;
    const split = splitDamage(
      state,
      unit,
      Math.round(ground.amount * multiplier),
    );
    const suffered = sufferDamage(unit, split.kept);
    events.push({
      type: "statusTick",
      unitId: unit.id,
      statusId: ground.id,
      name: ground.name,
      effect: "damage",
      amount: suffered.lost,
      hp: unit.hp,
      ...(ground.damageType ? { damageType: ground.damageType } : {}),
      multiplier,
      ...(suffered.absorbed ? { absorbed: suffered.absorbed } : {}),
    });
    reportDefences(unit, suffered, events);
    knockOutIfDown(state, unit, events);
    passDamage(
      state,
      unit,
      split,
      { damageType: ground.damageType ?? "fire", multiplier },
      events,
    );
  }
}

function expire(state: BattleState, ground: Ground, events: BattleEvent[]) {
  state.grounds = state.grounds.filter((g) => g !== ground);
  events.push({
    type: "groundExpired",
    casterId: ground.casterId,
    groundId: ground.id,
    name: ground.name,
    side: ground.side,
    row: ground.row,
  });
}
