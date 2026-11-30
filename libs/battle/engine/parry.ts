import { PARRY_RIPOSTE } from "@jforge/rules/core";
import { landHit } from "./closeRanks";
import { physicalHit } from "./damage";
import { isPetrified } from "./petrify";
import { isAlive } from "./stats";
import type { BattleEvent, BattleState, Skill, Status, Unit } from "./types";

// Parry (the Duelist): a `parry` status on its bearer. The first melee
// weapon blow on the bearer, a plain attack or a single-target strike
// that isn't thrown, is parried: the bearer takes none of it, the status
// ends, and the bearer ripostes at PARRY_RIPOSTE after the blow. Ranged
// hits, spells, areas and damage over time get through. A bearer turned
// to stone doesn't parry.

/**
 * The Parry on `target` that would turn aside `attacker`'s attack, or
 * `skill` if given; undefined if none would.
 */
export function parries(
  attacker: Unit,
  target: Unit,
  skill?: Skill,
): Status | undefined {
  if (
    attacker.side === target.side ||
    attacker.weapon.kind !== "melee" ||
    !isAlive(target) ||
    isPetrified(target)
  ) {
    return undefined;
  }
  if (
    skill &&
    (skill.effect.type !== "strike" ||
      skill.area !== "single" ||
      skill.effect.thrown)
  ) {
    return undefined;
  }
  return target.statuses.find((s) => s.effect === "parry");
}

/** `target` parries `attacker`: its Parry is spent. */
export function parry(
  target: Unit,
  attacker: Unit,
  status: Status,
  events: BattleEvent[],
): void {
  target.statuses = target.statuses.filter((s) => s !== status);
  events.push({ type: "parried", unitId: target.id, byId: attacker.id });
}

/** The riposte `bearer` answers `attacker` with, if both still stand. */
export function riposte(
  state: BattleState,
  bearer: Unit | null,
  attacker: Unit,
  events: BattleEvent[],
): void {
  if (!bearer || !isAlive(bearer) || !isAlive(attacker) || attacker.obstacle) {
    return;
  }
  events.push({ type: "riposted", unitId: attacker.id, byId: bearer.id });
  const hit = physicalHit(state, bearer, attacker, PARRY_RIPOSTE);
  landHit(state, bearer, attacker, hit, events);
}
