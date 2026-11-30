import {
  archetypeOf,
  canWear,
  equip,
  fitsSlot,
  handsFor,
  openSlot,
  unequip,
  type Character,
  type GearSlot,
} from "@jforge/rules/core";
import { starterKit } from "@jforge/content/catalogue";
import { MAX_PARTY_SIZE } from "@jforge/battle";
import type { Member, Run } from "./run";
import { formationOf } from "./formation";
import { clampLevel } from "./progression";
import { currentEncounter, moveOn } from "./level";
import { gearOf } from "./battles";

// The finds along the road (allies, gear, training) and changing gear
// from the bag.

export function canRecruit(run: Run): boolean {
  return run.party.length < MAX_PARTY_SIZE;
}

/** The traveller met here as they would join: in their starting kit. */
export function recruitOf(run: Run): Character | null {
  const encounter = currentEncounter(run);
  return encounter?.kind === "ally"
    ? starterKit(run.library, encounter.character)
    : null;
}

/**
 * Leaves an ally encounter. A recruit joins in their starting kit, at the
 * level of the party's weakest member. Only
 * if the party is full, the recruit can take the place of `replaceId`: that
 * member leaves, their gear goes in the bag and the recruit stands where
 * they stood.
 */
export function resolveAlly(
  run: Run,
  recruit: boolean,
  replaceId?: string,
): Run {
  const ally = recruitOf(run);
  if (run.defeated || !ally) return run;
  const next = moveOn(run);
  if (!recruit) return next;
  const room = canRecruit(run);
  // Someone makes way only when there is no room.
  const leaving = room ? undefined : run.party.find((c) => c.id === replaceId);
  if (!room && !leaving) return next;
  const staying = run.party.filter((c) => c !== leaving);
  const lowest = Math.min(...staying.map((c) => c.level));
  const joined: Member = { ...ally, level: lowest, xp: 0 };
  if (!leaving) return { ...next, party: [...run.party, joined] };
  const cell = formationOf(run)[leaving.id];
  const formation = { ...run.formation };
  delete formation[leaving.id];
  if (cell) formation[joined.id] = cell;
  return {
    ...next,
    party: run.party.map((c) => (c === leaving ? joined : c)),
    bag: [
      ...next.bag,
      ...Object.values(leaving.gear).filter(
        (id): id is string => id !== undefined && !!gearOf(run, id),
      ),
    ],
    formation,
  };
}

/**
 * Leaves a gear encounter with one of its pieces (`gearId`; null takes
 * none): on `characterId` (what they wore in that slot goes in the bag),
 * or in the bag.
 */
export function resolveGear(
  run: Run,
  gearId: string | null,
  characterId: string | null,
): Run {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "gear") return run;
  const next = moveOn(run);
  const found =
    gearId !== null && encounter.gearIds.includes(gearId)
      ? gearOf(run, gearId)
      : undefined;
  if (!found) return next;
  const stowed = { ...next, bag: [...next.bag, found.id] };
  const wearer = run.party.find((c) => c.id === characterId);
  return wearer
    ? changeGear(stowed, wearer.id, openSlot(wearer, found), found.id)
    : stowed;
}

/** Leaves a training encounter; `characterId` (if any) gains a level. */
export function resolveTraining(run: Run, characterId: string | null): Run {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "training") return run;
  return moveOn({
    ...run,
    party: run.party.map((c) =>
      c.id === characterId ? { ...c, level: clampLevel(c.level + 1) } : c,
    ),
  });
}

/**
 * Puts gear from the bag in a character's slot (`gearId`) if their class
 * can use it, or empties the slot (null). Whatever was worn there goes
 * back in the bag.
 */
export function changeGear(
  run: Run,
  characterId: string,
  slot: GearSlot,
  gearId: string | null,
): Run {
  const character = run.party.find((c) => c.id === characterId);
  // No changing gear once the fight is on.
  if (!character || run.committed) return run;
  const bag = [...run.bag];
  let changed: Member;
  if (gearId !== null) {
    const at = bag.indexOf(gearId);
    const gear = gearOf(run, gearId);
    if (
      at < 0 ||
      !gear ||
      !fitsSlot(archetypeOf(run.library, character), gear, slot) ||
      !canWear(run.library, character, gear)
    ) {
      return run;
    }
    bag.splice(at, 1);
    changed = equip(character, gear, slot);
  } else {
    changed = unequip(character, slot);
  }
  const worn = character.gear[slot];
  if (worn !== undefined && gearOf(run, worn)) bag.push(worn);
  // An empty or two-handed main hand leaves no hand for the off hand.
  const main = gearOf(run, changed.gear.weapon);
  const freed = changed.gear.offHand;
  const type = archetypeOf(run.library, character);
  if (freed !== undefined && (!main || handsFor(type, main) === 2)) {
    changed = unequip(changed, "offHand");
    if (gearOf(run, freed)) bag.push(freed);
  }
  return {
    ...run,
    bag,
    party: run.party.map((c) => (c.id === characterId ? changed : c)),
  };
}
