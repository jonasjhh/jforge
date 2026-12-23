import { SOUL_LINK_SHARE } from "@jforge/rules/core";
import { applyDamage, type Hit } from "./damage";
import { isAlive, statusOf } from "./stats";
import type { BattleEvent, BattleState, Unit } from "./types";

// Soul Link (the Enchanter): a `soulLink` status on an ally. While its
// caster stands, SOUL_LINK_SHARE of all damage the ally would take, from
// hits, spells, damage over time, burning ground and bombs, goes to the
// caster instead, as the ally's defence and resistances leave it and
// before either's shields. What was passed on isn't passed on again, so
// two linked to each other never loop. An execution isn't shared.

/** Damage on its way to a unit, split between it and who is linked to it. */
export interface LinkedDamage {
  kept: number;
  passed: number;
  linker: Unit | null;
}

/** Splits `amount` of damage about to land on `target`. */
export function splitDamage(
  state: BattleState,
  target: Unit,
  amount: number,
): LinkedDamage {
  const link = statusOf(target, "soulLink");
  const linker = link && state.units.find((u) => u.id === link.sourceId);
  const passed = Math.floor(amount * SOUL_LINK_SHARE);
  if (!linker || linker === target || !isAlive(linker) || passed <= 0) {
    return { kept: amount, passed: 0, linker: null };
  }
  return { kept: amount - passed, passed, linker };
}

/** Lands the passed part on the linker, after `target` took its own. */
export function passDamage(
  state: BattleState,
  target: Unit,
  { passed, linker }: LinkedDamage,
  type: Pick<Hit, "damageType" | "multiplier">,
  events: BattleEvent[],
): void {
  if (!linker) return;
  events.push({ type: "shared", unitId: target.id, byId: linker.id });
  applyDamage(state, linker, { ...type, amount: passed }, events, false, true);
}
