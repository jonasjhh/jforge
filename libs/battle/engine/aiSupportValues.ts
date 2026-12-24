import { summonsOf } from "./summons";
import { ROW_TAKEN } from "./damage";
import { RESCUE_BRACE } from "./rescue";
import { unitAt } from "./grid";
import { effectiveStat, isAlive } from "./stats";
import { GAUGE_FULL } from "./timeline";
import type { BattleState, Cell, Skill, SkillEffect, Unit } from "./types";

import {
  SUPPORT_VALUE,
  GAUGE_WEIGHT,
  SUMMON_VALUE,
  OBSTACLE_VALUE,
  REVIVE_VALUE,
  healValue,
  frailer,
} from "./aiValues";
// What helping one's side is worth to the AI: a rescue, MP back, a
// revive and a summon.

/**
 * Pulling an ally back to the back row is worth the damage it no longer
 * takes there, the more so the more it is hurt and the frailer it is than
 * the rescuer; nothing while it is above half HP. Half as much for a melee
 * ally, whose blows weaken back there, and less the gauge it loses. The
 * rescuer's brace counts like any helpful modifier, but only on top: it
 * alone is no reason to rescue.
 */
export function rescueValue(rescuer: Unit, ally: Unit): number {
  const hurt = 1 - ally.hp / effectiveStat(ally, "maxHp");
  if (hurt < 0.5) return 0;
  const shelter = ROW_TAKEN[ally.position.row] - ROW_TAKEN[2];
  const melee = ally.weapon.kind === "melee" ? 0.5 : 1;
  const gaugeLost = (GAUGE_WEIGHT * Math.max(0, ally.gauge)) / 2 / GAUGE_FULL;
  const gain = 4 * SUPPORT_VALUE * shelter * frailer(ally, rescuer) * hurt;
  const value = gain * melee - gaugeLost;
  if (value <= 0) return value;
  const braced = rescuer.modifiers.some((m) => m.source === RESCUE_BRACE.name);
  return value + (braced ? 0 : SUPPORT_VALUE);
}

/**
 * MP back is worth SUPPORT_VALUE once the unit can't afford any of its
 * other MP skills, and nothing before.
 */
export function restoreMpValue(unit: Unit): number {
  const spells = unit.skills.filter(
    (s) => s.mpCost > 0 && s.effect.type !== "restoreMp",
  );
  return spells.length > 0 && spells.every((s) => s.mpCost > unit.mp)
    ? SUPPORT_VALUE
    : 0;
}

/**
 * A fallen ally back: REVIVE_VALUE plus its HP the way healing it from 0
 * would count. Validation already ruled out foes and obstacles.
 */
export function reviveValue(
  state: BattleState,
  unit: Unit,
  power: number,
  cell: Cell,
): number {
  const fallen = unitAt(state, cell);
  if (!fallen || isAlive(fallen)) return 0;
  return REVIVE_VALUE + healValue(fallen, power * effectiveStat(unit, "magic"));
}

/** Whether a creature or unit can heal (the Dryad). */
const isHealer = ({ skills }: { skills?: Skill[] }) =>
  !!skills?.some((s) => s.effect.type === "heal");

/** A summoned creature that draws the enemies' blows. */
const TAUNTER_VALUE = 1.25 * SUMMON_VALUE;

/** A fresh summon on its own side; replacing one gains nothing. */
export function summonValue(
  state: BattleState,
  unit: Unit,
  effect: Extract<SkillEffect, { type: "summon" }>,
  cell: Cell,
): number {
  if (cell.side !== unit.side) return 0;
  const mine = summonsOf(state, unit, effect);
  if (mine.length >= (effect.total ?? effect.limit ?? 1)) return 0;
  if (effect.taunts) {
    // One to draw the blows is worth more than any other; a second, nothing.
    return mine.some((u) => u.taunts) ? 0 : TAUNTER_VALUE;
  }
  if (isHealer(effect.creature)) {
    // One is enough, and worth more the worse off an ally is.
    if (mine.some(isHealer)) return 0;
    const hurt = state.units
      .filter((u) => u.side === unit.side && isAlive(u) && !u.obstacle)
      .map((u) => 1 - u.hp / u.base.maxHp);
    return SUMMON_VALUE * (0.5 + Math.max(...hurt));
  }
  return effect.creature.obstacle ? OBSTACLE_VALUE : SUMMON_VALUE;
}
