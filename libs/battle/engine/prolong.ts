import type { BattleEvent, BattleState, Modifier, Status, Unit } from "./types";

// Prolong (the Enchanter): the effects on a unit that serve the caster's
// side, helpful ones on an ally and harmful ones on an enemy, last a share
// of their time left longer. Each effect can be prolonged once; put on
// afresh, it can be again. Bombs are left alone: longer is only later.

/** Whether each tick of `status` does something, rather than its time. */
const ticks = (status: Status) =>
  status.effect === "damage" || status.effect === "heal";

/** The effects on `target` that a prolonging `caster` would make last. */
export function prolongable(
  caster: Unit,
  target: Unit,
): { statuses: Status[]; modifiers: Modifier[] } {
  const harmful = caster.side !== target.side;
  const serves = (e: { harmful?: boolean; prolonged?: boolean }) =>
    !!e.harmful === harmful && !e.prolonged;
  return {
    statuses: target.statuses.filter((s) => serves(s) && s.effect !== "bomb"),
    modifiers: target.modifiers.filter(
      (m) => serves(m) && m.expiresAt !== undefined,
    ),
  };
}

/** How many ticks more `status` gets from prolonging it by `share`. */
export const extraTicks = (status: Status, share: number) =>
  Math.ceil(status.ticksLeft * share);

export function prolong(
  state: BattleState,
  caster: Unit,
  target: Unit,
  share: number,
  events: BattleEvent[],
): void {
  const { statuses, modifiers } = prolongable(caster, target);
  for (const status of statuses) {
    if (ticks(status)) status.ticksLeft += extraTicks(status, share);
    else status.nextTickAt += (status.nextTickAt - state.time) * share;
    status.prolonged = true;
  }
  for (const modifier of modifiers) {
    modifier.expiresAt! += (modifier.expiresAt! - state.time) * share;
    modifier.prolonged = true;
  }
  events.push({ type: "prolonged", unitId: target.id, byId: caster.id });
}
