import { canWear, type Gear, type GearSlot } from "@jforge/rules/core";
import { randomFrom } from "./random";
import type { Run } from "./run";
import type { OwnedUnit } from "./units";

// autob's gear: one piece drops after every round into the player's
// stash; a unit wears one per slot (weapon, armour, accessory), only what
// its class can use. What it takes off, and what it wore when sold or
// merged away, goes back in the stash. The house's units wear none.

/** The library's gear of the id, if the run has it. */
export const gearOf = (run: Run, id: string | undefined): Gear | undefined =>
  run.library.gear.find((g) => g.id === id);

/** The piece that drops after `round`: drawn from the seed and round. */
export function dropFor(run: Run, round: number): Gear | undefined {
  const gear = run.library.gear;
  if (gear.length === 0) return undefined;
  const random = randomFrom((run.seed * 17 + round * 104_729) >>> 0);
  return gear[Math.floor(random() * gear.length)];
}

/** The pieces a unit wears, as gear ids. */
export const wornBy = (unit: OwnedUnit): string[] =>
  Object.values(unit.gear ?? {}).filter((id): id is string => !!id);

/** Whether `unit`'s class can wear `gear`. */
export function canWearOn(run: Run, unit: OwnedUnit, gear: Gear): boolean {
  const character = run.characters.find((c) => c.id === unit.characterId);
  return !!character && canWear(run.library, character, gear);
}

/** The run with `unit` (by uid) changed, wherever it is. */
function withUnit(run: Run, uid: string, change: (u: OwnedUnit) => OwnedUnit) {
  return {
    ...run,
    board: run.board.map((b) =>
      b.unit.uid === uid ? { ...b, unit: change(b.unit) } : b,
    ),
    bench: run.bench.map((u) => (u?.uid === uid ? change(u) : u)),
  };
}

const findUnit = (run: Run, uid: string) =>
  run.board.find((b) => b.unit.uid === uid)?.unit ??
  run.bench.find((u) => u?.uid === uid) ??
  undefined;

/**
 * Puts a piece from the stash on a unit, in its slot; what it wore there
 * goes back in the stash. Refused if the piece isn't stashed or the
 * unit's class can't wear it.
 */
export function wear(run: Run, uid: string, gearId: string): Run | null {
  const unit = findUnit(run, uid);
  const gear = gearOf(run, gearId);
  const at = run.stash.indexOf(gearId);
  if (!unit || !gear || at < 0 || run.outcome !== "playing") return null;
  if (!canWearOn(run, unit, gear)) return null;
  const stash = run.stash.filter((_, i) => i !== at);
  const worn = unit.gear?.[gear.slot];
  return withUnit(
    { ...run, stash: worn ? [...stash, worn] : stash },
    uid,
    (u) => ({ ...u, gear: { ...u.gear, [gear.slot]: gear.id } }),
  );
}

/** Takes a unit's piece in `slot` off, back into the stash. */
export function takeOff(run: Run, uid: string, slot: GearSlot): Run | null {
  const unit = findUnit(run, uid);
  const worn = unit?.gear?.[slot];
  if (!unit || !worn || run.outcome !== "playing") return null;
  return withUnit({ ...run, stash: [...run.stash, worn] }, uid, (u) => {
    const gear = { ...u.gear };
    delete gear[slot];
    return { ...u, gear };
  });
}
