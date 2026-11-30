import { nextSeed, seedValue } from "@jforge/rules/core";

// autob's draws from the shared generator (Mulberry32), its state kept
// in the fight's plain data.

/** The next number in [0, 1) and the state after it. */
export function nextRandom(state: number): { value: number; state: number } {
  const next = nextSeed(state);
  return { value: seedValue(next), state: next };
}

/** A generator for code that draws many numbers in one go. */
export function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    const { value, state: next } = nextRandom(state);
    state = next;
    return value;
  };
}
