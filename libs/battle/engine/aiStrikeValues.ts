import { CHILL_SLOW } from "./chill";
import { isCoated } from "./coat";
import { mostHurtAlly } from "./judgment";
import { POISON } from "./poison";
import { IGNITE_BURN } from "./ignite";
import { BLEED } from "./bleed";
import { GARROTE } from "./garrote";
import { PIN_SLOW } from "./pin";
import { SUNDER_DEFENCE } from "./sunder";
import { canDisarm } from "./disarm";
import { staggeredGauge, strikeStagger } from "./stagger";
import { stolenMp } from "./steal";
import { WEAKEN_STATUS } from "./weaken";
import { effectiveStat } from "./stats";
import { GAUGE_FULL } from "./timeline";
import type { BattleState, SkillEffect, TargetingProfile, Unit } from "./types";

import { SUPPORT_VALUE, GAUGE_WEIGHT, healValue } from "./aiValues";
import { statusValue } from "./aiStatusValues";
// What a hit leaves besides its damage, to the AI: MP burned or stolen, a
// chill, a stagger, pin, burn, bleed, weaken or poison, and Judgment's mend.

/**
 * MP burned off a unit is worth SUPPORT_VALUE per its whole MP bar, and
 * only if it has skills to spend MP on.
 */
export function burnValue(
  victim: Unit,
  effect: Extract<SkillEffect, { type: "damage" }>,
): number {
  if (!effect.burnMp || victim.skills.length === 0) return 0;
  const maxMp = effectiveStat(victim, "maxMp");
  if (maxMp <= 0) return 0;
  return (SUPPORT_VALUE * Math.min(victim.mp, effect.burnMp)) / maxMp;
}

/**
 * A chill is a small slow: worth half SUPPORT_VALUE, unless the hit knocks
 * the foe out or it is already chilled.
 */
export function chillValue(
  victim: Unit,
  effect: Extract<SkillEffect, { type: "damage" }>,
  amount: number,
): number {
  if (!effect.chill || amount >= victim.hp) return 0;
  return victim.modifiers.some((m) => m.source === CHILL_SLOW.name)
    ? 0
    : SUPPORT_VALUE / 2;
}

/**
 * Knocking `share` of a gauge off a foe the hit doesn't knock out is
 * worth the gauge lost, as a gauge effect is; nothing on one casting.
 */
export function staggerValue(
  victim: Unit,
  share: number | undefined,
  amount: number,
): number {
  if (!share || victim.casting || amount >= victim.hp) return 0;
  return (
    (GAUGE_WEIGHT * (victim.gauge - staggeredGauge(victim, share))) / GAUGE_FULL
  );
}

/**
 * What a strike leaves behind on a foe it doesn't knock out: a stagger
 * (worth the gauge lost, as a gauge effect is), a pin, a burn, a bleed or
 * a Garrote (worth its damage over time, as a status is), or a disarm
 * (worth SUPPORT_VALUE, nothing on a natural weapon). A Garrote's
 * silence is valued with the other silences (aiSkills.ts).
 */
export function strikeExtra(
  p: TargetingProfile,
  unit: Unit,
  victim: Unit,
  effect: Extract<SkillEffect, { type: "strike" }>,
  amount: number,
): number {
  if (amount >= victim.hp) return 0;
  return (
    staggerValue(victim, strikeStagger(unit, effect), amount) +
    (effect.leaves === "pin" ? modifierValue(victim, PIN_SLOW.name) : 0) +
    (effect.leaves === "sunder"
      ? modifierValue(victim, SUNDER_DEFENCE.name)
      : 0) +
    (effect.leaves === "chill" ? chillMarkValue(victim) : 0) +
    (effect.leaves === "disarm" ? disarmValue(victim) : 0) +
    (effect.leaves === "ignite"
      ? statusValue(p, unit, victim, IGNITE_BURN, false)
      : 0) +
    (effect.leaves === "bleed"
      ? statusValue(p, unit, victim, BLEED, false)
      : 0) +
    (effect.leaves === "garrote"
      ? statusValue(p, unit, victim, GARROTE, false)
      : 0) +
    (effect.weaken ? statusValue(p, unit, victim, WEAKEN_STATUS, false) : 0) +
    (isCoated(unit) ? statusValue(p, unit, victim, POISON, false) : 0) +
    stealValue(unit, victim, effect.stealMp)
  );
}

/**
 * MP stolen is worth SUPPORT_VALUE per the victim's whole MP bar, if it
 * has skills to spend it on, as a burn is, and SUPPORT_VALUE per the
 * striker's whole bar for what it gains.
 */
export function stealValue(
  unit: Unit,
  victim: Unit,
  amount: number | undefined,
): number {
  if (!amount) return 0;
  const taken = stolenMp(victim, amount);
  if (taken === 0) return 0;
  const victimMax = effectiveStat(victim, "maxMp");
  const lost =
    victim.skills.length > 0 && victimMax > 0
      ? (SUPPORT_VALUE * taken) / victimMax
      : 0;
  const ownMax = effectiveStat(unit, "maxMp");
  const gained = Math.min(taken, Math.max(0, ownMax - unit.mp));
  return lost + (ownMax > 0 ? (SUPPORT_VALUE * gained) / ownMax : 0);
}

/**
 * Pinning or sundering a unit is worth SUPPORT_VALUE, as a harmful
 * modifier is, unless it already has that one (a hit that knocks it out
 * leaves nothing, see strikeExtra).
 */
function modifierValue(victim: Unit, name: string): number {
  return victim.modifiers.some((m) => m.source === name) ? 0 : SUPPORT_VALUE;
}

/**
 * Disarming a unit is worth SUPPORT_VALUE; nothing if its weapon is
 * natural, or already away (refreshing it is worth little).
 */
function disarmValue(victim: Unit): number {
  return canDisarm(victim) && !victim.disarmed ? SUPPORT_VALUE : 0;
}

/** A strike's chill: a small slow, worth half SUPPORT_VALUE, as a spell's. */
function chillMarkValue(victim: Unit): number {
  return victim.modifiers.some((m) => m.source === CHILL_SLOW.name)
    ? 0
    : SUPPORT_VALUE / 2;
}

/** Judgment's heal of `amount` on the caster's most-hurt ally. */
export function mendValue(
  state: BattleState,
  unit: Unit,
  amount: number,
): number {
  const ally = mostHurtAlly(state, unit);
  return ally ? healValue(ally, Math.floor(amount)) : 0;
}
