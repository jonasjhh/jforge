import { POISON } from "./poison";
import { DEFENCE_K } from "./damage";
import { IGNITE_BURN } from "./ignite";
import { BLEED } from "./bleed";
import {
  durabilityOf as durability,
  estimatePower,
  offenseOf as offense,
  type PowerTuning,
} from "@jforge/rules/core";
import type { CombatantDef } from "./types";

// An estimate of how dangerous a combatant is, in the units of the
// encounter threat budget: the shared strength estimate of rules
// (@jforge/rules/core, power.ts) with the battle's own numbers. Melee's
// built-in monsters keep their hand-tuned threat.

/** Lowest estimate: even a harmless unit takes up a cell and a turn. */
export const MIN_THREAT = 1;

const THREAT: PowerTuning = {
  /**
   * Fitted to auto-played battles: for each of a range of monsters
   * (stronger and weaker goblins, the built-ins, the party types), how
   * many copies the built-in party beats about half the time on the Hard
   * budget. A pool of designed monsters then plays about as hard as the
   * built-in one.
   */
  scale: 0.023,
  min: MIN_THREAT,
  defenceK: DEFENCE_K,
  poison: POISON,
  ignite: IGNITE_BURN,
  bleed: BLEED,
};

/** Damage per game time: its best action times its speed. */
export const offenseOf = (def: CombatantDef): number => offense(def, THREAT);

/** How much damage it takes to bring down. */
export const durabilityOf = (def: CombatantDef): number =>
  durability(def, THREAT);

/** Estimated threat, rounded to a tenth, at least MIN_THREAT. */
export const estimateThreat = (def: CombatantDef): number =>
  estimatePower(def, THREAT);
