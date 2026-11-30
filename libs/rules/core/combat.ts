// The damage maths every game's fights share.

/** Higher K means defence matters less. */
export const DEFENCE_K = 50;

/** Share of raw damage that gets through `defence` (or spirit): K / (K + it). */
export function defenceFactor(defence: number): number {
  return DEFENCE_K / (DEFENCE_K + defence);
}
