import { DEFENCE_K, defenceFactor } from "@jforge/rules/core";
import { expectedPhysicalDamage, wouldKnockOut } from "./damage";
import { farness } from "./grid";
import { mpPrice } from "./shapeshift";
import { effectiveStat } from "./stats";
import type { Skill, TargetingProfile, Unit } from "./types";

// How much a skill is worth to the AI, in the units of a target score: a
// plain attack on a healthy, unarmoured target is worth about 1 (see
// targetScore). Every effect lands on friend and foe alike, so each victim
// counts for its side: good for the caster's side is positive.

// The common measures of the AI's skill values: a hit, a heal, how much
// frailer one unit is than another, and what a skill's price costs.

/** A buff on an ally or a debuff on a foe, worth about one plain attack. */
export const SUPPORT_VALUE = 1;
/** Healing: weight x share of max HP restored x share of max HP missing. */
export const HEAL_WEIGHT = 4;
/** Damage and healing over time are worth less than up front. */
export const OVER_TIME = 0.6;
/** A delayed skill may land on an empty cell; it is worth this much. */
export const CAST_DISCOUNT = 0.75;
/** Spending all of its MP costs the AI this much score; less, pro rata. */
const MP_WEIGHT = 0.5;
/** Paying all of its current HP would cost this much score. */
const HP_WEIGHT = 2;
/** A full gauge given to an ally (or taken from a foe). */
export const GAUGE_WEIGHT = 1.2;
/** A summoned creature; an obstacle (a boulder) is worth less. */
export const SUMMON_VALUE = 1.5;
export const OBSTACLE_VALUE = 0.4;
/** An ally back in the fight, on top of the HP it comes back with. */
export const REVIVE_VALUE = 2;

/**
 * What hitting `target` for `amount` is worth to `unit`: the finish bonus
 * if it would knock the target out, plus the wounded and soft factors less
 * the distance cost (never below 0, so hitting one more foe never hurts),
 * scaled by how the hit compares with a plain weapon attack on it. A plain
 * attack scores exactly targetScore without its noise, unless that is
 * below 0.
 */
export function hitValue(
  p: TargetingProfile,
  unit: Unit,
  target: Unit,
  amount: number,
): number {
  if (amount <= 0) return 0;
  const plain = Math.max(1, expectedPhysicalDamage(unit, target));
  const wounded = 1 - target.hp / target.base.maxHp;
  const soft = defenceFactor(effectiveStat(target, "defence"));
  const finish = wouldKnockOut(target, amount) ? p.finish : 0;
  const far = (p.near ?? 0) * farness(unit, target);
  const worth = Math.max(0, p.wounded * wounded + p.soft * soft - far);
  return finish + (amount / plain) * worth;
}

/** HP actually restored by `amount` of healing, as a weighted share. */
export function healValue(target: Unit, amount: number): number {
  const max = target.base.maxHp;
  const restored = Math.min(max - target.hp, Math.max(0, amount));
  return HEAL_WEIGHT * (restored / max) * (1 - target.hp / max);
}

/** How much frailer `ally` is than `protector`: 0 (as tough) to 1. */
export function frailer(ally: Unit, protector: Unit): number {
  const toughness = (u: Unit) =>
    effectiveStat(u, "maxHp") * (1 + effectiveStat(u, "defence") / DEFENCE_K);
  return Math.max(0, 1 - toughness(ally) / toughness(protector));
}

/** The score a skill's price costs: a share of MP left and of HP. */
export function skillCost(unit: Unit, skill: Skill): number {
  const maxMp = unit.base.maxMp;
  const mp = maxMp > 0 ? (MP_WEIGHT * mpPrice(unit, skill)) / maxMp : 0;
  const hp = skill.hpCost ? (HP_WEIGHT * skill.hpCost) / unit.hp : 0;
  return mp + hp;
}
