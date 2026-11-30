import {
  archetypeOf,
  canWear,
  fitsSlot,
  handsFor,
  SLOT_KINDS,
  type Gear,
  type GearSlot,
} from "@jforge/rules/core";
import { randomFrom } from "./random";
import type { Run } from "./run";
import type { OwnedUnit } from "./units";

// autob's gear: one piece drops after every round into the player's
// stash; a unit wears one per slot (AUTOB_SLOTS: weapon, off hand, body
// and a ring), only what its class can use. What it takes off, and what it wore when sold or
// merged away, goes back in the stash. The house's units wear none.

/** The slots autob's units wear gear in: fewer than jrpg's, to keep it simple. */
export const AUTOB_SLOTS = [
  "weapon",
  "offHand",
  "body",
  "ring1",
] as const satisfies readonly GearSlot[];
export type AutobSlot = (typeof AUTOB_SLOTS)[number];

const isAutobSlot = (slot: GearSlot): slot is AutobSlot =>
  (AUTOB_SLOTS as readonly GearSlot[]).includes(slot);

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

const typeOf = (run: Run, unit: OwnedUnit) => {
  const character = run.characters.find((c) => c.id === unit.characterId);
  return character && archetypeOf(run.library, character);
};

/**
 * Where `gear` goes on `unit`: autob's slot of its kind, except a second
 * one-handed weapon for a Dual Wield class, which goes in a free off hand.
 * Null for gear autob has no slot for.
 */
export function slotFor(
  run: Run,
  unit: OwnedUnit,
  gear: Gear,
): AutobSlot | null {
  const type = typeOf(run, unit);
  const offHandFree = !!unit.gear?.weapon && !unit.gear?.offHand;
  if (offHandFree && fitsSlot(type, gear, "offHand")) return "offHand";
  return AUTOB_SLOTS.find((slot) => SLOT_KINDS[slot] === gear.slot) ?? null;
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
 * Puts a piece from the stash on a unit, in `slot` (by default where
 * {@link slotFor} puts it); what it wore there goes back in the stash,
 * and so does its off hand when the main hand takes both hands. Refused
 * if the piece isn't stashed, doesn't fit the slot or the unit's class
 * can't wear it.
 */
export function wear(
  run: Run,
  uid: string,
  gearId: string,
  slot?: GearSlot,
): Run | null {
  const unit = findUnit(run, uid);
  const gear = gearOf(run, gearId);
  const at = run.stash.indexOf(gearId);
  if (!unit || !gear || at < 0 || run.outcome !== "playing") return null;
  const to = slot ?? slotFor(run, unit, gear);
  if (
    !to ||
    !isAutobSlot(to) ||
    !canWearOn(run, unit, gear) ||
    !fitsSlot(typeOf(run, unit), gear, to)
  ) {
    return null;
  }
  const freed =
    to === "weapon" && handsFor(typeOf(run, unit), gear) === 2
      ? unit.gear?.offHand
      : undefined;
  const back = [unit.gear?.[to], freed].filter((id): id is string => !!id);
  return withUnit(
    { ...run, stash: [...run.stash.filter((_, i) => i !== at), ...back] },
    uid,
    (u) => {
      const worn = { ...u.gear, [to]: gear.id };
      if (freed) delete worn.offHand;
      return { ...u, gear: worn };
    },
  );
}

/**
 * Takes a unit's piece in `slot` off, back into the stash; taking off
 * the main hand takes off the off hand too, which needs it.
 */
export function takeOff(run: Run, uid: string, slot: GearSlot): Run | null {
  const unit = findUnit(run, uid);
  const worn = unit?.gear?.[slot];
  if (!unit || !worn || run.outcome !== "playing") return null;
  const freed = slot === "weapon" ? unit.gear?.offHand : undefined;
  const back = freed ? [worn, freed] : [worn];
  return withUnit({ ...run, stash: [...run.stash, ...back] }, uid, (u) => {
    const gear = { ...u.gear };
    delete gear[slot];
    if (freed) delete gear.offHand;
    return { ...u, gear };
  });
}
