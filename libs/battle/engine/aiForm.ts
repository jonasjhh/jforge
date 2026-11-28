import { valueAt } from "./aiMove";
import { frontmostAt } from "./front";
import { GRID_COLUMNS, GRID_ROWS, cellOf } from "./grid";
import { validateMove } from "./move";
import { validateSkill } from "./skillAim";
import type { BattleState, Command, Position, Unit } from "./types";

// The AI and forms (Bear Form): a unit with a shapeshift skill takes its
// form once it is the frontmost unit in its column. Covered again, it steps
// to a cell where it is frontmost if it can, else it changes back.

/** What a unit with a form does about it this turn, or null for nothing. */
export function formCommand(state: BattleState, unit: Unit): Command | null {
  const skill = unit.skills.find((s) => s.effect.type === "shapeshift");
  if (!skill) return null;
  const cell = cellOf(unit);
  const shift: Command = { type: "skill", skillId: skill.id, cell };
  const canShift = validateSkill(state, unit, skill, cell) === null;
  if (!unit.shifted) return frontmostAt(state, unit) && canShift ? shift : null;
  if (frontmostAt(state, unit)) return null;
  const step = frontStep(state, unit);
  if (step) return { type: "move", to: step };
  return canShift ? shift : null;
}

/** The best adjacent cell where `unit` would be frontmost, if any. */
function frontStep(state: BattleState, unit: Unit): Position | null {
  let best: { to: Position; value: number } | null = null;
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLUMNS; col++) {
      const to = { col, row };
      if (validateMove(state, unit, to) !== null) continue;
      if (!frontmostAt(state, unit, to)) continue;
      const value = valueAt(state, unit, to);
      if (!best || value > best.value) best = { to, value };
    }
  }
  return best?.to ?? null;
}
