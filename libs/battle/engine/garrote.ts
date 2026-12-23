import { passDamage, splitDamage } from "./soulLink";
import {
  knockOutIfDown,
  reportDefences,
  resistance,
  sufferDamage,
} from "./damage";
import type {
  BattleEvent,
  BattleState,
  Status,
  StatusDef,
  Unit,
} from "./types";

// Garrote (Assassin): a light strike that leaves a long, slow slash bleed
// whose ticks grow with the target's max HP, so it hurts big targets most,
// and silences its target for a short while (blocking its spells). Bleed Out ends the Garrote and
// deals all its ticks left at once, harder. A strike's `leaves:
// "garrote"` and `bleedOut`.

/** What a Garrote leaves on a target that survives it. */
export const GARROTE: StatusDef = {
  id: "garroted",
  name: "Garrote",
  effect: "damage",
  harmful: true,
  damageType: "slash",
  stat: "attack",
  power: 0.1,
  maxHpShare: 0.012,
  interval: 60,
  ticks: 10,
};

/** A Garrote's short silence: the Sage's Silence, shorter. */
export const GARROTE_SILENCE: StatusDef = {
  id: "silenced",
  name: "Silenced",
  effect: "silence",
  harmful: true,
  stat: "magic",
  power: 0,
  interval: 90,
  ticks: 1,
};

/** The Garrote on `unit`, if it has one. */
export function garroteOn(unit: Unit): Status | undefined {
  return unit.statuses.find((s) => s.id === GARROTE.id);
}

/**
 * What a Bleed Out at `factor` would deal to `unit` from its Garrote: its
 * ticks left at once, times `factor`, with its slash resistance. 0 with
 * no Garrote.
 */
export function bleedOutAmount(unit: Unit, factor: number): number {
  const garrote = garroteOn(unit);
  if (!garrote) return 0;
  const multiplier = resistance(unit, garrote.damageType ?? "slash");
  return Math.round(garrote.amount * garrote.ticksLeft * factor * multiplier);
}

/**
 * Ends `unit`'s Garrote, dealing its ticks left at once at `factor`. Not
 * a hit: it sets off nothing a hit does (a coated blade's poison).
 */
export function bleedOut(
  state: BattleState,
  unit: Unit,
  factor: number,
  events: BattleEvent[],
): void {
  const garrote = garroteOn(unit);
  if (!garrote) return;
  const amount = bleedOutAmount(unit, factor);
  unit.statuses = unit.statuses.filter((s) => s !== garrote);
  const split = splitDamage(state, unit, amount);
  const suffered = sufferDamage(unit, split.kept);
  events.push({
    type: "statusTick",
    unitId: unit.id,
    statusId: garrote.id,
    name: garrote.name,
    effect: garrote.effect,
    amount: suffered.lost,
    hp: unit.hp,
    damageType: garrote.damageType ?? "slash",
    multiplier: resistance(unit, garrote.damageType ?? "slash"),
    ...(suffered.absorbed ? { absorbed: suffered.absorbed } : {}),
  });
  events.push({
    type: "statusExpired",
    unitId: unit.id,
    statusId: garrote.id,
    name: garrote.name,
  });
  reportDefences(unit, suffered, events);
  knockOutIfDown(state, unit, events);
  passDamage(
    state,
    unit,
    split,
    { damageType: garrote.damageType ?? "slash", multiplier: 1 },
    events,
  );
}
