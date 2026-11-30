// Mulberry32: a seeded random number generator whose whole state is one
// number, so a game's state stays plain data.

/** The generator's state after `state`. */
export function nextSeed(state: number): number {
  return (state + 0x6d2b79f5) >>> 0;
}

/** The number in [0, 1) the generator gives at `state`. */
export function seedValue(state: number): number {
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
