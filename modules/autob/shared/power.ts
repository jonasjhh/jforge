import {
  estimatePower as estimate,
  type PowerTuning,
} from "@jforge/rules/core";
import { DEFENCE_K, type UnitDef } from "./types";

// An estimate of a class's power, used only to rank the classes into price
// tiers (units.ts) until prices are balanced on their own: the shared
// strength estimate of rules (@jforge/rules/core, power.ts) with autob's
// own numbers, autob's to change. A unit's encounter strength is its gold
// cost, not this (units.ts).

const POWER: PowerTuning = {
  /** Only the ranking the estimate gives matters. */
  scale: 0.023,
  min: 1,
  defenceK: DEFENCE_K,
  poison: { power: 0.4, ticks: 5 },
  ignite: { power: 0.15, ticks: 5 },
  bleed: { power: 0.15, ticks: 5 },
};

/** Estimated power, rounded to a tenth, at least 1. */
export const estimatePower = (def: UnitDef): number => estimate(def, POWER);
