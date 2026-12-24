import type { BattleState, SkillEffect, Unit } from "./types";

/**
 * The summons of `caster` that count against `effect`'s limit, oldest
 * first (units are appended as they are summoned): those of its kind, or
 * all but obstacles when it has a limit in `total`.
 */
export function summonsOf(
  state: BattleState,
  caster: Unit,
  effect: Extract<SkillEffect, { type: "summon" }>,
): Unit[] {
  return state.units.filter(
    (u) =>
      u.summonedBy === caster.id &&
      !u.vanished &&
      (effect.total ? !u.obstacle : u.defId === effect.creature.id),
  );
}
