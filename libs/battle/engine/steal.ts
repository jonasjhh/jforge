import { effectiveStat } from "./stats";
import type { BattleEvent, Unit } from "./types";

// A stealing hit (the Dragoon's Lancet) takes MP from its target and gives
// it to the striker: the target loses as much as it has, up to the
// strike's amount, and the striker gains what it took, up to its max MP.

/** How much MP a steal of `amount` takes from `target`. */
export function stolenMp(target: Unit, amount: number): number {
  return Math.max(0, Math.min(target.mp, amount));
}

/** Moves up to `amount` of `target`'s MP to `striker`. */
export function stealMp(
  striker: Unit,
  target: Unit,
  amount: number,
  events: BattleEvent[],
): void {
  const taken = stolenMp(target, amount);
  if (taken === 0) return;
  target.mp -= taken;
  events.push({
    type: "mpBurned",
    unitId: target.id,
    amount: taken,
    mp: target.mp,
  });
  const room = Math.max(0, effectiveStat(striker, "maxMp") - striker.mp);
  const gained = Math.min(taken, room);
  if (gained === 0) return;
  striker.mp += gained;
  events.push({
    type: "mpRestored",
    unitId: striker.id,
    amount: gained,
    mp: striker.mp,
  });
}
