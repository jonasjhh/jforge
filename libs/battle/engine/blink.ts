import { unitAt } from "./grid";
import { isHidden } from "./stealth";
import { isAlive } from "./stats";
import type { BattleEvent, BattleState, Position, Unit } from "./types";

// Blink Strike (Spellblade): the striker blinks to its own front-row cell
// in its target's column, which must be empty (or its own), and strikes
// from there past cover.

function blinkCell(target: Unit): Position {
  return { col: target.position.col, row: 0 };
}

/** `unit` as it would stand after blinking at `target`: a copy. */
export function blinked(unit: Unit, target: Unit): Unit {
  return { ...unit, position: blinkCell(target) };
}

/** Why `unit` can't blink at `target`, or null if it can. */
export function blinkBlock(
  state: BattleState,
  unit: Unit,
  target: Unit,
): string | null {
  const there = unitAt(state, { side: unit.side, ...blinkCell(target) });
  return there && there !== unit
    ? "The front-row cell in that column is taken"
    : null;
}

/** Every enemy `unit` could blink at and strike now. */
export function blinkTargets(state: BattleState, unit: Unit): Unit[] {
  return state.units.filter(
    (u) =>
      u.side !== unit.side &&
      isAlive(u) &&
      !isHidden(u) &&
      blinkBlock(state, unit, u) === null,
  );
}

/** Moves `unit` to its front-row cell in `target`'s column. */
export function blink(unit: Unit, target: Unit, events: BattleEvent[]): void {
  const from = { ...unit.position };
  unit.position = blinkCell(target);
  events.push({
    type: "teleported",
    unitId: unit.id,
    from,
    to: { ...unit.position },
    blink: true,
  });
}
