import type { StrikeMark } from "@jforge/rules/core";
import { applyDamage } from "./damage";
import { COLLISION_POWER, moveBy, pushBlocker, pushDestination } from "./push";
import { edgeOnHit } from "./arcaneEdge";
import { poisonOnHit } from "./coat";
import { drainInto, strikeHit, strikePower, strikeType } from "./strikeHit";
import { mendMostHurt } from "./judgment";
import { isRooted } from "./stoneSkin";
import { landHit } from "./closeRanks";
import { chainTarget } from "./chain";
import { type MeleeReactions, meet, parried } from "./meleeReactions";
import { mirrored } from "./mirrorImage";
import { DISARM, disarmWeapon } from "./disarm";
import { CHILL_SLOW } from "./chill";
import { IGNITE_BURN } from "./ignite";
import { BLEED } from "./bleed";
import { PIN_SLOW } from "./pin";
import { SUNDER_DEFENCE } from "./sunder";
import { GARROTE, GARROTE_SILENCE, bleedOut } from "./garrote";
import { stagger, strikeStagger } from "./stagger";
import { executeHit } from "./execute";
import { stealMp } from "./steal";
import { WEAKEN_STATUS } from "./weaken";
import { applyModifier, applyStatus } from "./status";
import { isAlive } from "./stats";
import type {
  BattleEvent,
  BattleState,
  Skill,
  SkillEffect,
  Unit,
} from "./types";

// A strike skill landing on one of its victims: the blow (pushed, repeated,
// chained) and everything it leaves behind.

type Strike = Extract<SkillEffect, { type: "strike" }>;

type Mark = (
  state: BattleState,
  striker: Unit,
  target: Unit,
  events: BattleEvent[],
) => void;

/** What each mark does to a target that survives the strike. */
const STRIKE_MARKS: Record<StrikeMark, Mark> = {
  pin: (state, _striker, target, events) =>
    applyModifier(state, target, PIN_SLOW, events),
  sunder: (state, _striker, target, events) =>
    applyModifier(state, target, SUNDER_DEFENCE, events),
  chill: (state, _striker, target, events) =>
    applyModifier(state, target, CHILL_SLOW, events),
  disarm: (state, striker, target, events) => {
    if (disarmWeapon(target)) {
      applyStatus(state, striker, target, DISARM, events);
    }
  },
  garrote: (state, striker, target, events) => {
    applyStatus(state, striker, target, GARROTE, events);
    applyStatus(state, striker, target, GARROTE_SILENCE, events);
  },
  ignite: (state, striker, target, events) =>
    applyStatus(state, striker, target, IGNITE_BURN, events),
  bleed: (state, striker, target, events) =>
    applyStatus(state, striker, target, BLEED, events),
};

/** Whether `target` can carry what a strike leaves: alive, not an obstacle. */
function carries(target: Unit): boolean {
  return isAlive(target) && !target.obstacle;
}

/**
 * `unit`'s strike `skill` landing on `target`, at `ambush` times the power.
 * The Fire Shield, Set Spears or Parry it meets is noted in `reactions`.
 */
export function strike(
  state: BattleState,
  reactions: MeleeReactions,
  unit: Unit,
  target: Unit,
  skill: Skill,
  effect: Strike,
  ambush: number,
  events: BattleEvent[],
): void {
  if (mirrored(unit, target, events, skill)) return;
  if (parried(reactions, unit, target, events, skill)) return;
  if (effect.execute) {
    meet(state, reactions, unit, target, false);
    const hit = executeHit(target, strikeType(unit, effect));
    applyDamage(state, target, hit, events, true);
    return;
  }
  // Decide the move first: a blocked push hits harder instead, and
  // the crash is reported before the blow it causes.
  // Stone Skin holds its ground: no move, and no crash either.
  const rooted = effect.push !== undefined && isRooted(target);
  if (rooted) events.push({ type: "unmoved", unitId: target.id });
  const to =
    effect.push && !rooted
      ? pushDestination(state, target, effect.push)
      : undefined;
  const blocked = to === null;
  if (blocked && effect.push) {
    const blocker = pushBlocker(state, target, effect.push);
    events.push({
      type: "collided",
      unitId: target.id,
      ...(blocker ? { blockerId: blocker.id } : {}),
    });
  }
  const power =
    strikePower(unit, target, skill, effect) *
    (blocked ? COLLISION_POWER : 1) *
    ambush;
  const hit = strikeHit(
    state,
    unit,
    target,
    skill,
    effect,
    power,
    // A crash into something is impact damage.
    blocked ? "impact" : strikeType(unit, effect),
  );
  // Close Ranks and Set Spears answer a melee blow, not a thrown one.
  const melee = !effect.thrown;
  meet(state, reactions, unit, target, melee);
  const suffered = landHit(state, unit, target, hit, events, melee);
  // Dual Strike: the same blow again while the target stands.
  for (let i = 1; i < (effect.hits ?? 1) && isAlive(target); i++) {
    const again = strikeHit(
      state,
      unit,
      target,
      skill,
      effect,
      power,
      strikeType(unit, effect),
    );
    suffered.lost += landHit(state, unit, target, again, events, melee).lost;
  }
  if (effect.bleedOut && isAlive(target)) {
    bleedOut(state, target, effect.bleedOut, events);
  }
  if (effect.chain) {
    const next = chainTarget(state, target);
    if (next) {
      meet(state, reactions, unit, next, false);
      const jump = strikeHit(
        state,
        unit,
        next,
        skill,
        effect,
        strikePower(unit, next, skill, effect) * effect.chain * ambush,
        strikeType(unit, effect),
      );
      applyDamage(state, next, jump, events);
    }
  }
  if (effect.mend && isAlive(unit)) {
    mendMostHurt(state, unit, suffered.lost, effect.mend, events);
  }
  if (effect.drain && isAlive(unit)) {
    drainInto(unit, suffered.lost, effect.drain, events);
  }
  edgeOnHit(state, unit, target, hit.amount, events);
  poisonOnHit(state, unit, target, hit.amount, events);
  if (to && isAlive(target)) moveBy(target, to, events);
  if (effect.leaves && carries(target)) {
    STRIKE_MARKS[effect.leaves](state, unit, target, events);
  }
  if (effect.weaken && carries(target)) {
    applyStatus(
      state,
      unit,
      target,
      { ...WEAKEN_STATUS, dealt: effect.weaken },
      events,
    );
  }
  const staggered = strikeStagger(unit, effect);
  if (staggered > 0 && carries(target)) {
    stagger(state, target, staggered, events);
  }
  if (effect.stealMp && isAlive(target)) {
    stealMp(unit, target, effect.stealMp, events);
  }
}
