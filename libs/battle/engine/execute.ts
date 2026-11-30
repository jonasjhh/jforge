import { hasStatus } from "./stats";
import { resistance, type Hit } from "./damage";
import type { DamagePreview } from "./preview";
import { isPetrified } from "./petrify";
import type { DamageType, Unit } from "./types";

// An execution (the Fighter's Execute) is aimed only at a foe below a
// share of its max HP, never a boss or one turned to stone, and takes all
// the HP it has left, past shields and Mana Shield. A lifeline still holds
// it at 1 HP, and immunity to its type still stops it.

/** Why `target` can't be executed below `below` of its max HP, or null. */
export function executeBlock(below: number, target: Unit): string | null {
  if (target.boss) return `${target.name} is too mighty to execute`;
  if (isPetrified(target)) return `${target.name} is turned to stone`;
  if (target.hp >= below * target.base.maxHp) {
    return `${target.name} isn't hurt enough to execute`;
  }
  return null;
}

/** The execution's hit: all of `target`'s HP, or nothing if immune. */
export function executeHit(target: Unit, damageType: DamageType): Hit {
  const multiplier = resistance(target, damageType);
  return { amount: multiplier === 0 ? 0 : target.hp, damageType, multiplier };
}

/** What an execution would do: knock out, unless a lifeline holds. */
export function executePreview(
  target: Unit,
  damageType: DamageType,
): DamagePreview {
  const { amount, multiplier } = executeHit(target, damageType);
  const held = hasStatus(target, "lifeline");
  return { amount, multiplier, knocksOut: amount > 0 && !held };
}
