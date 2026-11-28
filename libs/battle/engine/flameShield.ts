import {
  knockOutIfDown,
  reportDefences,
  resistance,
  sufferDamage,
} from "./damage";
import { isAlive } from "./stats";
import type { BattleEvent, BattleState, Status, Unit } from "./types";

// Fire Shield (Spellblade): a helpful `flameShield` status. While it lasts
// the unit's defence is up (its `defence` strength), and each melee attack
// that hits it burns the attacker for the status's amount of fire damage:
// once per attack, however many shielded units it hits.

/** The Fire Shield `attacker` meets by hitting `target`, if any. */
export function shieldAgainst(
  attacker: Unit,
  target: Unit,
): Status | undefined {
  if (attacker.weapon.kind !== "melee" || attacker.side === target.side) {
    return undefined;
  }
  return target.statuses.find((s) => s.effect === "flameShield");
}

/** Burns `attacker` for the shield's amount, after resistances. */
export function burnAttacker(
  state: BattleState,
  attacker: Unit,
  shield: Status | undefined,
  events: BattleEvent[],
): void {
  if (!shield || !isAlive(attacker) || attacker.obstacle) return;
  const damageType = shield.damageType ?? "fire";
  const multiplier = resistance(attacker, damageType);
  const suffered = sufferDamage(
    attacker,
    Math.round(shield.amount * multiplier),
  );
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
}
