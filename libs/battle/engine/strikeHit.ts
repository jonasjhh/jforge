import { magicalHit, physicalHit, type Hit } from "./damage";
import { finisherFactor, woundedFactor } from "./finisher";
import { restoreHp } from "./units";
import { waveFactor } from "./wave";
import type {
  BattleEvent,
  BattleState,
  DamageType,
  Skill,
  SkillEffect,
  Unit,
} from "./types";

// A weapon strike's hit: its type (the weapon's, or the skill's own), its
// power on a target (finisher, wounded, a wave's fade), the share of it
// that is magic (Umbral Sweep), and drain back into the striker.

type Strike = Extract<SkillEffect, { type: "strike" }>;

/** The type a strike deals: the skill's own, or the weapon's. */
export const strikeType = (unit: Unit, effect: Strike): DamageType =>
  effect.element ?? unit.weapon.damageType;

/**
 * A strike's power on `target`, before ambush and collisions: its power,
 * the finisher and wounded bonuses, and a wave's fade over the rows.
 */
export function strikePower(
  unit: Unit,
  target: Unit,
  skill: Skill,
  effect: Strike,
): number {
  return (
    effect.power *
    finisherFactor(effect, target) *
    woundedFactor(effect, target) *
    (skill.area === "wave" ? waveFactor(unit, target) : 1)
  );
}

/**
 * A strike's hit on `target`: attack against defence, and `magicShare` of
 * the power as magic against spirit, added up, all of `damageType`. A
 * wave fades by its rows, so melee row scaling doesn't apply to it, nor
 * to a throw.
 */
export function strikeHit(
  state: BattleState,
  unit: Unit,
  target: Unit,
  skill: Skill,
  effect: Strike,
  power: number,
  damageType: DamageType,
): Hit {
  const magic = effect.magicShare ?? 0;
  const defenceShare = 1 - (effect.armourPierce ?? 0);
  const byRow = skill.area !== "wave" && !effect.thrown;
  const physical = physicalHit(
    state,
    unit,
    target,
    power * (1 - magic),
    damageType,
    defenceShare,
    byRow,
    effect.byDefence ? "defence" : "attack",
  );
  if (magic === 0) return physical;
  const magical = magicalHit(state, unit, target, power * magic, damageType);
  return { ...physical, amount: physical.amount + magical.amount };
}

/** Heals `unit` by `share` of the HP a hit took (not what a shield took). */
export function drainInto(
  unit: Unit,
  lost: number,
  share: number,
  events: BattleEvent[],
): void {
  const amount = restoreHp(unit, Math.floor(lost * share));
  if (amount > 0) {
    events.push({ type: "heal", unitId: unit.id, amount, hp: unit.hp });
  }
}
