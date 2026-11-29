import { chargeCost } from "./arcaneCharge";
import type { BattleEvent, Skill, SkillEffect, Unit } from "./types";

// Bear Form (Druid): a shapeshift skill. The caster takes the form's
// weapon and multiplies its base max HP, attack and defence, healing by
// the max HP gained. It keeps the form until it uses the skill again,
// which is free, or is knocked out; in a form it uses no other skill.
// Going back gives up the max HP gained and as much HP (never below 1).

type Form = Extract<SkillEffect, { type: "shapeshift" }>["form"];

/** Whether `skill`, used now, would take `unit` back out of its form. */
function shiftsBack(unit: Unit, skill: Skill): boolean {
  return !!unit.shifted && unit.shifted.skillId === skill.id;
}

/**
 * The MP `unit` pays to use `skill` now: going back is free, and arcane
 * charges add to a charging spell's price.
 */
export function mpPrice(unit: Unit, skill: Skill): number {
  return shiftsBack(unit, skill) ? 0 : skill.mpCost + chargeCost(unit, skill);
}

/** Why a form stops `unit` using `skill`, or null if it doesn't. */
export function formBlock(unit: Unit, skill: Skill): string | null {
  if (!unit.shifted || shiftsBack(unit, skill)) return null;
  return `${unit.name} can't use skills in ${unit.shifted.name}`;
}

/** Takes the skill's form, or leaves it if `unit` is in it. */
export function shapeshift(
  unit: Unit,
  skill: Skill,
  form: Form,
  events: BattleEvent[],
): void {
  if (shiftsBack(unit, skill)) {
    shiftBack(unit, events);
    return;
  }
  const base = unit.base;
  const maxHp = Math.round(base.maxHp * form.maxHp);
  const hpGained = Math.max(0, maxHp - base.maxHp);
  unit.shifted = {
    skillId: skill.id,
    name: form.name,
    base,
    weapon: unit.weapon,
    hpGained,
  };
  unit.base = {
    ...base,
    maxHp,
    attack: Math.round(base.attack * form.attack),
    defence: Math.round(base.defence * form.defence),
  };
  unit.weapon = form.weapon;
  unit.hp += hpGained;
  events.push({
    type: "shifted",
    unitId: unit.id,
    form: form.name,
    hp: unit.hp,
  });
}

/**
 * Takes `unit` out of its form, if it is in one: its own stats and weapon
 * back, less the HP the form gave (never below 1 while it stands).
 */
export function shiftBack(unit: Unit, events: BattleEvent[]): void {
  const shifted = unit.shifted;
  if (!shifted) return;
  unit.base = shifted.base;
  unit.weapon = shifted.weapon;
  unit.shifted = undefined;
  if (unit.hp > 0) {
    unit.hp = Math.min(
      shifted.base.maxHp,
      Math.max(1, unit.hp - shifted.hpGained),
    );
  }
  events.push({
    type: "shiftedBack",
    unitId: unit.id,
    form: shifted.name,
    hp: unit.hp,
  });
}
