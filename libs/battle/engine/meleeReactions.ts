import { burnAttacker, shieldAgainst } from "./flameShield";
import { parries, parry, riposte } from "./parry";
import { spearsAgainst, thrustBack } from "./setSpears";
import type { BattleEvent, BattleState, Skill, Status, Unit } from "./types";

// What an attack or a strike sets off on the defenders it meets, each
// answered once, after the whole action: a Fire Shield (or Frost Armour)
// burns the attacker, Set Spears thrusts back, a Parry ripostes. The first
// of each kind met is the one that answers.

/** The answers an action has met so far. */
export interface MeleeReactions {
  shield?: Status;
  spears: Unit | null;
  riposter: Unit | null;
}

/** None met yet. */
export function meleeReactions(): MeleeReactions {
  return { spears: null, riposter: null };
}

/**
 * Notes the shield `attacker` meets on `target` and, for a melee blow
 * (not a thrown one, not an execution), the spears set in its row.
 */
export function meet(
  state: BattleState,
  reactions: MeleeReactions,
  attacker: Unit,
  target: Unit,
  melee = true,
): void {
  reactions.shield ??= shieldAgainst(attacker, target);
  if (melee) reactions.spears ??= spearsAgainst(state, attacker, target);
}

/**
 * Whether `target` parries `attacker`'s attack, or `skill` if given; if
 * so its Parry is spent and it will riposte.
 */
export function parried(
  reactions: MeleeReactions,
  attacker: Unit,
  target: Unit,
  events: BattleEvent[],
  skill?: Skill,
): boolean {
  const status = parries(attacker, target, skill);
  if (!status) return false;
  parry(target, attacker, status, events);
  reactions.riposter ??= target;
  return true;
}

/** The defenders met answer `attacker`, once each, after its action. */
export function answer(
  state: BattleState,
  reactions: MeleeReactions,
  attacker: Unit,
  events: BattleEvent[],
): void {
  burnAttacker(state, attacker, reactions.shield, events);
  thrustBack(state, reactions.spears, attacker, events);
  riposte(state, reactions.riposter, attacker, events);
}
