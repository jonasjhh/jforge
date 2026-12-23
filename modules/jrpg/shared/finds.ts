import {
  archetypeOf,
  canWear,
  equip,
  fitsSlot,
  handsFor,
  openSlot,
  unequip,
  type Character,
  type Gear,
  type GearSlot,
} from "@jforge/rules/core";
import { starterKit } from "@jforge/content/catalogue";
import { MAX_PARTY_SIZE } from "@jforge/battle";
import type { Member, Run } from "./run";
import { formationOf } from "./formation";
import { levelWaiting, xpToNext } from "./progression";
import { mapTier } from "./scaling";
import { plainId, tierId } from "./world";
import { buyGear, inTown } from "./town";
import { currentEncounter, moveOn } from "./level";
import { gearOf } from "./battles";

// The finds along the road (allies, gear, training), and changing gear
// from the bag in town.

export function canRecruit(run: Run): boolean {
  return run.party.length < MAX_PARTY_SIZE;
}

/**
 * The traveller met here as they would join: in their starting kit, at the
 * tier of the map.
 */
export function recruitOf(run: Run): Character | null {
  const encounter = currentEncounter(run);
  if (encounter?.kind !== "ally") return null;
  const recruit = starterKit(run.library, encounter.character);
  const gear = Object.entries(recruit.gear).map(([slot, id]) => {
    const better = tierId(plainId(id), mapTier(run.depth));
    return [slot, gearOf(run, better)?.id ?? id];
  });
  return { ...recruit, gear: Object.fromEntries(gear) };
}

/**
 * Leaves an ally encounter. A recruit joins in their starting kit, at the
 * level of the party's weakest member and with the experience that member
 * has gathered, so they level along in town. Only if the party is full, the recruit can take the place of `replaceId`: that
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
  const { level, xp } = staying.reduce((least, c) =>
    c.level < least.level || (c.level === least.level && c.xp < least.xp)
      ? c
      : least,
  );
  const joined: Member = { ...ally, level, xp };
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
 * none) in the bag, to be put on in town.
 */
export function resolveGear(run: Run, gearId: string | null): Run {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "gear") return run;
  const found =
    gearId !== null && encounter.gearIds.includes(gearId)
      ? gearOf(run, gearId)
      : undefined;
  return moveOn(found ? { ...run, bag: [...run.bag, found.id] } : run);
}

/**
 * Leaves a training encounter; `characterId` (if any) gains the experience
 * of one more level than theirs already pays for.
 */
export function resolveTraining(run: Run, characterId: string | null): Run {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "training") return run;
  return moveOn({
    ...run,
    party: run.party.map((c) =>
      c.id === characterId ? { ...c, xp: c.xp + xpToNext(levelWaiting(c)) } : c,
    ),
  });
}

/**
 * In town: puts gear from the bag in a character's slot (`gearId`) if their
 * class can use it, or empties the slot (null). Whatever was worn there goes
 * back in the bag.
 */
export function changeGear(
  run: Run,
  characterId: string,
  slot: GearSlot,
  gearId: string | null,
): Run {
  const character = run.party.find((c) => c.id === characterId);
  if (!character || !inTown(run)) return run;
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

/**
 * What `character` takes off to wear `gear` from a shop, in the slot
 * openSlot gives it; null if they can't: not their class's, or an off-hand
 * piece beside a weapon that needs both hands.
 */
export function takenOffFor(
  run: Run,
  character: Character,
  gear: Gear,
): Gear[] | null {
  const slot = openSlot(character, gear);
  const holding = { ...run, bag: [...run.bag, gear.id] };
  const after = changeGear(holding, character.id, slot, gear.id).party.find(
    (c) => c.id === character.id,
  );
  if (!after || after === character || after.gear[slot] !== gear.id)
    return null;
  return Object.entries(character.gear).flatMap(([at, id]) =>
    after.gear[at as GearSlot] === id ? [] : (gearOf(run, id) ?? []),
  );
}

/** Buys a piece and puts it on a character; what they take off is bagged. */
export function buyAndWear(run: Run, gearId: string, characterId: string): Run {
  const character = run.party.find((c) => c.id === characterId);
  const gear = gearOf(run, gearId);
  const bought = buyGear(run, gearId);
  if (!character || !gear || bought === run) return run;
  if (!takenOffFor(run, character, gear)) return run;
  return changeGear(bought, characterId, openSlot(character, gear), gearId);
}
