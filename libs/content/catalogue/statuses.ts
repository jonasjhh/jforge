import type { StatusDef } from "@jforge/rules/core";

/**
 * A status that only marks its bearer for a while (Taunt, Parry, Stone
 * Skin): no amount of its own, and a single tick, at `interval`, that
 * ends it. Helpful and on attack unless it says otherwise; strengths
 * (`dealt`, `taken`, `defence`) and the like go in as they are.
 */
export function marker(
  def: Pick<StatusDef, "id" | "name" | "effect" | "interval"> &
    Partial<StatusDef>,
): StatusDef {
  return { harmful: false, stat: "attack", power: 0, ticks: 1, ...def };
}
