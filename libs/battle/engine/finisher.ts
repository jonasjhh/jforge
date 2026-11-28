import { FINISH_BELOW } from "@jforge/rules/core";
import type { SkillEffect, Unit } from "./types";

// A finishing strike (the Rogue's Coup de Grâce) hits a badly hurt target
// far harder. Built into the strike, not a general second effect.

/** The multiplier a strike's `finisher` gives on `target`: 1 if none. */
export function finisherFactor(
  effect: Extract<SkillEffect, { type: "strike" }>,
  target: Unit,
): number {
  if (!effect.finisher) return 1;
  const below = effect.finishBelow ?? FINISH_BELOW;
  return target.hp < below * target.base.maxHp ? effect.finisher : 1;
}

/**
 * The multiplier a strike's `wounded` gives on `target`: 1 at full HP,
 * growing with the share of its max HP it has lost (Umbral Sweep).
 */
export function woundedFactor(
  effect: Extract<SkillEffect, { type: "strike" }>,
  target: Unit,
): number {
  if (!effect.wounded) return 1;
  const lost = Math.max(0, 1 - target.hp / target.base.maxHp);
  return 1 + effect.wounded * lost;
}
