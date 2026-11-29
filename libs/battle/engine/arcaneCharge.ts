import type { Skill, SkillEffect, Unit } from "./types";

// Arcane Blast (Mage): a damage spell with a `charge`. Each cast gives its
// caster a charge, up to the charge's `max`; each charge held adds `bonus`
// to the spell's power and `cost` to its MP price. Any other action (a
// skill, an attack, a move, defending or waiting) ends the charges.

type Damage = Extract<SkillEffect, { type: "damage" }>;

/** The charges `unit` holds for `skill`'s charge, or 0. */
function heldFor(unit: Unit, effect: SkillEffect): number {
  return effect.type === "damage" && effect.charge ? (unit.charges ?? 0) : 0;
}

/** The MP the charges `unit` holds add to `skill`'s price. */
export function chargeCost(unit: Unit, skill: Skill): number {
  const effect = skill.effect;
  if (effect.type !== "damage" || !effect.charge) return 0;
  return heldFor(unit, effect) * effect.charge.cost;
}

/** The power multiplier the charges `caster` holds give `effect`. */
export function chargePower(caster: Unit | undefined, effect: Damage): number {
  if (!caster || !effect.charge) return 1;
  return 1 + heldFor(caster, effect) * effect.charge.bonus;
}

/**
 * After `unit` acts: a charging spell (`skill`) adds a charge, up to its
 * max; anything else ends the charges.
 */
export function afterAction(unit: Unit, skill?: Skill): void {
  const effect = skill?.effect;
  if (effect?.type === "damage" && effect.charge) {
    unit.charges = Math.min(effect.charge.max, (unit.charges ?? 0) + 1);
    return;
  }
  delete unit.charges;
}
