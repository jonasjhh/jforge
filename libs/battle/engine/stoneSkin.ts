import { hasStatus } from "./stats";
import type { Unit } from "./types";

// Stone Skin (Geomancer): a helpful `stoneSkin` status. While it lasts the
// unit's defence is x1.5 (its `defence` strength) and pushes and pulls don't move it: the strike
// still lands as a normal hit, never as a crash.

/** Whether pushes and pulls leave `unit` where it stands. */
export function isRooted(unit: Unit): boolean {
  return hasStatus(unit, "stoneSkin");
}
