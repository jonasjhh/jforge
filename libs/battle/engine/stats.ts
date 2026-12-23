import type { StatName, Status, StatusDef, Unit } from "./types";

/**
 * (base + sum of adds) x product of muls, never below 0; then what a
 * modifier takes off last (`less`), which may go below 0.
 */
export function effectiveStat(unit: Unit, stat: StatName): number {
  let add = 0;
  let mul = 1;
  let less = 0;
  for (const m of unit.modifiers) {
    if (m.stat !== stat) continue;
    less += m.less ?? 0;
    if (m.op === "add") add += m.value;
    else mul *= m.value;
  }
  // Statuses' defence strengths (Stone Skin) and speed strengths (Frenzy).
  if (stat === "defence") {
    for (const s of unit.statuses) mul *= s.defence ?? 1;
  }
  if (stat === "speed") {
    for (const s of unit.statuses) mul *= s.speed ?? 1;
  }
  return Math.max(0, (unit.base[stat] + add) * mul) - less;
}

export function isAlive(unit: Unit): boolean {
  return unit.hp > 0;
}

/** How many harmful statuses and modifiers `unit` carries. */
export function harmfulCount(unit: Unit): number {
  return (
    unit.statuses.filter((s) => s.harmful).length +
    unit.modifiers.filter((m) => m.harmful).length
  );
}

/** The first status of kind `effect` on `unit`, if any. */
export function statusOf(
  unit: Unit,
  effect: StatusDef["effect"],
): Status | undefined {
  return unit.statuses.find((s) => s.effect === effect);
}

/** Whether `unit` carries a status of kind `effect`. */
export function hasStatus(unit: Unit, effect: StatusDef["effect"]): boolean {
  return statusOf(unit, effect) !== undefined;
}
