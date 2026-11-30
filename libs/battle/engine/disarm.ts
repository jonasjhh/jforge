import { hasStatus } from "./stats";
import type { StatusDef, Unit, Weapon } from "./types";

// Disarm (the Duelist): a strike that knocks its target's main-hand
// weapon away for a while. Until its `disarm` status ends (expiry,
// cleanse or knock-out) the target fights with Bare Hands; the off hand
// keeps what it holds. Natural weapons (fangs, claws, fists) can't be
// knocked away: the strike still lands but leaves no status.

/** What a disarmed unit fights with: weak, blunt and close. */
export const BARE_HANDS: Weapon = {
  id: "bare-hands",
  name: "Bare Hands",
  columns: 1,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
  power: 0.3,
  natural: true,
};

/** The status Disarm leaves while the weapon is away. */
export const DISARM: StatusDef = {
  id: "disarmed",
  name: "Disarmed",
  effect: "disarm",
  harmful: true,
  stat: "attack",
  power: 0,
  interval: 150,
  ticks: 1,
};

/** Whether Disarm would take `target`'s weapon (or keep it away). */
export function canDisarm(target: Unit): boolean {
  return !!target.disarmed || (!target.weapon.natural && !target.obstacle);
}

/**
 * Knocks `target`'s main-hand weapon away, keeping it to give back.
 * Returns whether the target is disarmed now (already being so counts).
 */
export function disarmWeapon(target: Unit): boolean {
  if (!canDisarm(target)) return false;
  if (!target.disarmed) {
    target.disarmed = target.weapon;
    target.weapon = BARE_HANDS;
  }
  return true;
}

/**
 * Gives `unit` its weapon back once no Disarm is left on it; in a form
 * (Bear Form), the weapon it goes back to.
 */
export function rearm(unit: Unit): void {
  if (!unit.disarmed || hasStatus(unit, "disarm")) {
    return;
  }
  if (unit.shifted) unit.shifted.weapon = unit.disarmed;
  else unit.weapon = unit.disarmed;
  unit.disarmed = undefined;
}
