import { nextSeed, seedValue } from "@jforge/rules/core";
import type { BattleState } from "./types";

/**
 * Next random number in [0, 1), advancing the generator stored in the
 * state (mulberry32). Only call on a state the caller owns.
 */
export function nextRandom(state: BattleState): number {
  state.rng = nextSeed(state.rng);
  return seedValue(state.rng);
}

/** A standalone seeded generator, for things outside a battle. */
export function createRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = nextSeed(s);
    return seedValue(s);
  };
}
