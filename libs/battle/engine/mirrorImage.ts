import { hasStatus } from "./stats";
import type { BattleEvent, Skill, Unit } from "./types";

// Mirror Image (the Enchanter): a `mirrorImage` status on its bearer. The
// next single-target hit an enemy lands on the bearer, melee, ranged or
// spell, strikes the illusion instead: it does nothing, nor does anything
// it would have left, and the status ends. Areas and damage over time get
// through, and don't end it. An attacker doesn't see through it: neither
// the AI nor the damage preview counts it.

/** Whether `skill`, or a plain attack without one, is a single-target hit. */
function isSingleHit(skill?: Skill): boolean {
  if (!skill) return true;
  const { type } = skill.effect;
  return skill.area === "single" && (type === "strike" || type === "damage");
}

/**
 * Whether `attacker`'s attack on `target`, or `skill` if given, strikes a
 * Mirror Image instead; if so, the image is spent.
 */
export function mirrored(
  attacker: Unit,
  target: Unit,
  events: BattleEvent[],
  skill?: Skill,
): boolean {
  if (attacker.side === target.side || !isSingleHit(skill)) return false;
  if (!hasStatus(target, "mirrorImage")) return false;
  target.statuses = target.statuses.filter((s) => s.effect !== "mirrorImage");
  events.push({ type: "mirrored", unitId: target.id, byId: attacker.id });
  return true;
}
