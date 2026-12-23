import { passDamage, splitDamage } from "./soulLink";
import { petrify } from "./petrify";
import { isSpell, strengthsOf } from "@jforge/rules/core";
import { strengthOn } from "./strengths";
import {
  knockOutIfDown,
  reportDefences,
  resistance,
  sufferDamage,
} from "./damage";
import { explode } from "./bomb";
import { chargePower } from "./arcaneCharge";
import { cellOf, sameCell } from "./grid";
import { effectiveStat, harmfulCount, isAlive } from "./stats";
import { restoreHp } from "./units";
import { rearm } from "./disarm";
import type {
  BattleEvent,
  BattleState,
  Cell,
  SkillEffect,
  StatusDef,
  Unit,
} from "./types";

// Float tolerance for "a tick is due".
const EPSILON = 1e-9;

/**
 * Puts a status on `target`. Reapplying the same status refreshes it (new
 * amount, full duration) instead of stacking a second copy. A damaging
 * status doesn't take hold on a target immune to its damage type.
 */
export function applyStatus(
  state: BattleState,
  caster: Unit,
  target: Unit,
  def: StatusDef,
  events: BattleEvent[],
): void {
  if (def.damageType && resistance(target, def.damageType) === 0) return;
  // The caster's own dealt strengths (Blessing, Weaken) carry into its
  // damage over time and bombs.
  const dealt =
    def.effect === "damage" || def.effect === "bomb"
      ? strengthOn(caster, "dealt")
      : 1;
  const amount = statusAmount(caster, target, def, dealt);
  target.statuses = target.statuses.filter((s) => s.id !== def.id);
  target.statuses.push({
    id: def.id,
    name: def.name,
    effect: def.effect,
    ...(def.damageType ? { damageType: def.damageType } : {}),
    harmful: def.harmful,
    amount,
    interval: def.interval,
    nextTickAt: state.time + def.interval,
    ticksLeft: def.ticks,
    ...(def.worsens
      ? { growth: Math.max(1, Math.round(amount * def.worsens)) }
      : {}),
    sourceId: caster.id,
    ...strengthsOf(def),
  });
  events.push({
    type: "statusApplied",
    unitId: target.id,
    statusId: def.id,
    name: def.name,
    ticks: def.ticks,
  });
  if (def.effect === "petrify") petrify(state, target, events);
  // Silence breaks a spell in progress (not a skill, such as Aimed Shot).
  const cast =
    target.casting &&
    target.skills.find((s) => s.id === target.casting!.skillId);
  if (def.effect === "silence" && target.casting && cast && isSpell(cast)) {
    events.push({
      type: "castFizzled",
      unitId: target.id,
      skillName: target.casting.skillName,
    });
    target.casting = undefined;
  }
}

/**
 * A status's amount per tick from `caster` on `target`: power x the
 * caster's stat, plus its share of the target's max HP, times `dealt`.
 * At least 1.
 */
export function statusAmount(
  caster: Unit,
  target: Unit,
  def: StatusDef,
  dealt = 1,
): number {
  const ofHp = (def.maxHpShare ?? 0) * effectiveStat(target, "maxHp");
  return Math.max(
    1,
    Math.round((def.power * effectiveStat(caster, def.stat) + ofHp) * dealt),
  );
}

/** Game time until the next status tick on any living unit. */
export function timeToNextTick(state: BattleState): number {
  let next = Infinity;
  for (const unit of state.units) {
    if (!isAlive(unit)) continue;
    for (const status of unit.statuses) {
      next = Math.min(next, status.nextTickAt - state.time);
    }
  }
  return next;
}

/** Runs every tick that is due now. Returns true if any ran. */
export function runDueTicks(
  state: BattleState,
  events: BattleEvent[],
): boolean {
  let ran = false;
  for (const unit of state.units) {
    if (!isAlive(unit)) continue;
    for (const status of [...unit.statuses]) {
      if (status.nextTickAt > state.time + EPSILON) continue;
      ran = true;
      TICKS[status.effect]?.(state, unit, status, events);
      // A damage tick can knock the unit out, which clears its statuses.
      if (!isAlive(unit)) break;
      // A bomb takes itself off when it goes off.
      if (!unit.statuses.includes(status)) continue;
      status.ticksLeft -= 1;
      if (status.ticksLeft <= 0) {
        unit.statuses = unit.statuses.filter((s) => s !== status);
        events.push({
          type: "statusExpired",
          unitId: unit.id,
          statusId: status.id,
          name: status.name,
        });
        rearm(unit);
      } else {
        status.nextTickAt += status.interval;
      }
    }
  }
  return ran;
}

type Tick = (
  state: BattleState,
  unit: Unit,
  status: Unit["statuses"][number],
  events: BattleEvent[],
) => void;

/**
 * What a status does on each of its ticks, by effect. One with none here
 * (Taunt, Parry, Stone Skin) does nothing on its single tick: it just ends.
 */
const TICKS: Partial<Record<StatusDef["effect"], Tick>> = {
  bomb: (state, unit, status, events) =>
    explode(state, unit, status, cellOf(unit), events),
  damage: (state, unit, status, events) => {
    const multiplier = status.damageType
      ? resistance(unit, status.damageType)
      : 1;
    const split = splitDamage(
      state,
      unit,
      Math.round(status.amount * multiplier),
    );
    const suffered = sufferDamage(unit, split.kept);
    events.push({
      type: "statusTick",
      unitId: unit.id,
      statusId: status.id,
      name: status.name,
      effect: status.effect,
      amount: suffered.lost,
      hp: unit.hp,
      ...(status.damageType ? { damageType: status.damageType } : {}),
      multiplier,
      ...(suffered.absorbed ? { absorbed: suffered.absorbed } : {}),
    });
    reportDefences(unit, suffered, events);
    knockOutIfDown(state, unit, events);
    passDamage(
      state,
      unit,
      split,
      { damageType: status.damageType ?? "arcane", multiplier },
      events,
    );
  },
  heal: (_state, unit, status, events) => {
    const amount = restoreHp(
      unit,
      Math.round(status.amount * strengthOn(unit, "healed")),
    );
    events.push({
      type: "statusTick",
      unitId: unit.id,
      statusId: status.id,
      name: status.name,
      effect: status.effect,
      amount,
      hp: unit.hp,
    });
  },
};

/**
 * Empowered: casting, or with a helpful status (Regen, a shield) or a
 * helpful modifier (Haste, Iron Stance). Rebuke hits such a unit harder.
 */
function isEmpowered(unit: Unit): boolean {
  return (
    !!unit.casting ||
    unit.statuses.some((s) => !s.harmful) ||
    unit.modifiers.some((m) => !m.harmful)
  );
}

/**
 * A damage spell's power on `target`, one of `shared` units it hits, with
 * its split, bonus and charges if they apply, and its edge if `target`
 * stands off the aimed cell `aim`.
 */
export function spellPower(
  effect: Extract<SkillEffect, { type: "damage" }>,
  target: Unit,
  shared = 1,
  caster?: Unit,
  aim?: Cell,
): number {
  const edge =
    effect.edge !== undefined && aim && !sameCell(cellOf(target), aim)
      ? effect.edge
      : 1;
  const base = effect.split
    ? Math.min(effect.power, effect.split / Math.max(1, shared))
    : effect.power;
  const bonus = effect.vsEmpowered && isEmpowered(target);
  // Unravel: once per harmful effect it tears off, up to its most.
  const each = effect.unravel
    ? Math.min(effect.unravel / base, harmfulCount(target))
    : 1;
  return (
    base *
    each *
    (bonus ? effect.vsEmpowered! : 1) *
    chargePower(caster, effect) *
    edge
  );
}

/**
 * Removes every harmful status (Poison) and harmful timed modifier (Slow)
 * from `target`, reporting each one, as cured or as `unravelled`.
 */
export function cleanse(
  target: Unit,
  events: BattleEvent[],
  unravelled = false,
): void {
  const how = unravelled ? { unravelled: true as const } : {};
  for (const status of target.statuses.filter((s) => s.harmful)) {
    events.push({
      type: "statusRemoved",
      unitId: target.id,
      statusId: status.id,
      name: status.name,
      ...how,
    });
  }
  target.statuses = target.statuses.filter((s) => !s.harmful);
  rearm(target);
  for (const modifier of target.modifiers.filter((m) => m.harmful)) {
    events.push({
      type: "statusRemoved",
      unitId: target.id,
      statusId: modifier.source,
      name: modifier.source,
      ...how,
    });
  }
  target.modifiers = target.modifiers.filter((m) => !m.harmful);
}

/**
 * Puts a timed modifier on `target`. Reapplying the same one (same name)
 * refreshes its duration instead of stacking.
 */
export function applyModifier(
  state: BattleState,
  target: Unit,
  def: Extract<SkillEffect, { type: "modify" }>["modifier"],
  events: BattleEvent[],
): void {
  target.modifiers = target.modifiers.filter((m) => m.source !== def.name);
  target.modifiers.push({
    stat: def.stat,
    op: def.op,
    value: def.value,
    ...(def.less ? { less: def.less } : {}),
    source: def.name,
    expiresAt: state.time + def.duration,
    harmful: def.harmful,
  });
  events.push({
    type: "modifierApplied",
    unitId: target.id,
    source: def.name,
    harmful: def.harmful,
  });
}
