import { passDamage, splitDamage } from "./soulLink";
import {
  knockOutIfDown,
  reportDefences,
  resistance,
  sufferDamage,
} from "./damage";
import { isAlive } from "./stats";
import { applyModifier } from "./status";
import { CHILL_SLOW } from "./chill";
import type { BattleEvent, BattleState, Status, Unit } from "./types";

// Fire Shield (Spellblade): a helpful `flameShield` status. While it lasts
// the unit's defence is up (its `defence` strength), and each melee attack
// that hits it burns the attacker for the status's amount of fire damage:
// once per attack, however many shielded units it hits. Frost Armour
// (Frostguard) is a `frostArmour` status: a shield (damage.ts) with a
// `defence` strength that chills each melee attacker instead of burning
// it.

/** The Fire Shield or Frost Armour `attacker` meets by hitting `target`. */
export function shieldAgainst(
  attacker: Unit,
  target: Unit,
): Status | undefined {
  if (attacker.weapon.kind !== "melee" || attacker.side === target.side) {
    return undefined;
  }
  return target.statuses.find(
    (s) => s.effect === "flameShield" || s.effect === "frostArmour",
  );
}

/**
 * Burns `attacker` for the Fire Shield's amount, after resistances, or
 * chills it for Frost Armour (even on the blow that shatters it).
 */
export function burnAttacker(
  state: BattleState,
  attacker: Unit,
  shield: Status | undefined,
  events: BattleEvent[],
): void {
  if (!shield || !isAlive(attacker) || attacker.obstacle) return;
  if (shield.effect === "frostArmour") {
    applyModifier(state, attacker, CHILL_SLOW, events);
    return;
  }
  const damageType = shield.damageType ?? "fire";
  const multiplier = resistance(attacker, damageType);
  const amount = Math.round(shield.amount * multiplier);
  const split = splitDamage(state, attacker, amount);
  const suffered = sufferDamage(attacker, split.kept);
  events.push({
    type: "statusTick",
    unitId: attacker.id,
    statusId: shield.id,
    name: shield.name,
    effect: shield.effect,
    amount: suffered.lost,
    hp: attacker.hp,
    damageType,
    multiplier,
    ...(suffered.absorbed ? { absorbed: suffered.absorbed } : {}),
  });
  reportDefences(attacker, suffered, events);
  knockOutIfDown(state, attacker, events);
  passDamage(state, attacker, split, { damageType, multiplier }, events);
}
