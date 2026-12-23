import { DEFENCE_STAGGER_MAX } from "@jforge/rules/core";
import { GAUGE_FULL } from "./timeline";
import { effectiveStat } from "./stats";
import type { BattleEvent, BattleState, SkillEffect, Unit } from "./types";
import { dropReady } from "./units";

// A staggering hit (the Lancer's Staggering Thrust) knocks part of the
// target's turn gauge away, so its next turn comes later. A unit busy
// casting is not affected (its gauge waits anyway), and a gauge already
// below 0 (a bow's late start) is not lowered further. Shield Slam
// staggers by the striker's defence, up to DEFENCE_STAGGER_MAX.

/** The share of a gauge a strike knocks off: its own, plus by defence. */
export function strikeStagger(
  unit: Unit,
  effect: Extract<SkillEffect, { type: "strike" }>,
): number {
  const byDefence = effect.staggerPerDefence
    ? Math.min(
        DEFENCE_STAGGER_MAX,
        effect.staggerPerDefence * Math.max(0, effectiveStat(unit, "defence")),
      )
    : 0;
  return (effect.stagger ?? 0) + byDefence;
}

/** The gauge `unit` would be left with after losing `share` of a full one. */
export function staggeredGauge(unit: Unit, share: number): number {
  return Math.max(Math.min(unit.gauge, 0), unit.gauge - share * GAUGE_FULL);
}

/** Knocks `share` of a full gauge off `target`, if it isn't casting. */
export function stagger(
  state: BattleState,
  target: Unit,
  share: number,
  events: BattleEvent[],
): void {
  if (target.casting) return;
  const gauge = staggeredGauge(target, share);
  if (gauge === target.gauge) return;
  target.gauge = gauge;
  if (gauge < GAUGE_FULL) dropReady(state, target.id);
  events.push({ type: "gaugeChanged", unitId: target.id, gauge });
}
