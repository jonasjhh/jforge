import {
  canWear,
  fitsSlot,
  handsFor,
  nextClasses,
  type Archetype,
  type GearSlot,
  type Library,
} from "@jforge/rules/core";
import { starterKit } from "@jforge/content/catalogue";
import { BASE_CLASSES } from "@jforge/content/jrpg";
import type { Member, Run } from "./run";
import { gearOf } from "./battles";
import { levelCleared } from "./level";
import { mapLevel, mapTier } from "./scaling";
import { plainId, tierId } from "./world";

// How members advance along the class graph: from a base class to a
// secondary one and on to a specialisation, in town, one link at a time and
// never back.

/** The level a member needs for each step along the graph. */
export const ADVANCE_LEVELS = [5, 10];

/**
 * How many steps along the graph a class is from the base classes: 0 for
 * those, 1 for a secondary class, 2 for a specialisation. Null for a class
 * no base class leads to.
 */
export function classStep(library: Library, classId: string): number | null {
  let reached = BASE_CLASSES;
  for (let step = 0; step <= ADVANCE_LEVELS.length; step++) {
    if (reached.includes(classId)) return step;
    reached = reached.flatMap((id) =>
      nextClasses(library, id).map((a) => a.id),
    );
  }
  return null;
}

/** The step of the graph a party that keeps up with this map has reached. */
export function mapStep(depth: number): number {
  return ADVANCE_LEVELS.filter((level) => mapLevel(depth) >= level).length;
}

/** The classes a member is of the level to advance to; none if not yet. */
export function advancesFor(library: Library, member: Member): Archetype[] {
  const step = classStep(library, member.archetypeId);
  const needed = step === null ? undefined : ADVANCE_LEVELS[step];
  if (needed === undefined || member.level < needed) return [];
  return nextClasses(library, member.archetypeId);
}

/**
 * In town: a member takes a link of the graph to the class `classId`. They
 * keep their level, what they grew by in their old class and the gear the
 * new one can use; the rest goes in the bag. If that leaves them without a
 * weapon they get the class's basic one, at the map's tier. Their skills
 * are the new class's only: every talent point is theirs to spend again.
 */
export function advance(run: Run, memberId: string, classId: string): Run {
  const member = run.party.find((c) => c.id === memberId);
  if (!member || !levelCleared(run)) return run;
  const type = advancesFor(run.library, member).find((a) => a.id === classId);
  if (!type) return run;
  const changed: Member = {
    ...member,
    skills: undefined,
    talents: undefined,
    archetypeId: classId,
    gear: {},
    past: [
      ...(member.past ?? []),
      { classId: member.archetypeId, level: member.level },
    ],
  };
  const bag = [...run.bag];
  const gear = { ...member.gear };
  const takeOff = (slot: GearSlot) => {
    const id = gear[slot];
    delete gear[slot];
    if (id !== undefined && gearOf(run, id)) bag.push(id);
  };
  for (const slot of Object.keys(gear) as GearSlot[]) {
    const piece = gearOf(run, gear[slot]);
    const fits =
      piece &&
      fitsSlot(type, piece, slot) &&
      canWear(run.library, changed, piece);
    if (!fits) takeOff(slot);
  }
  const kit = starterKit(run.library, changed).gear;
  const give = (slot: GearSlot) => {
    const id = kit[slot];
    if (id === undefined || gear[slot] !== undefined) return;
    const better = tierId(plainId(id), mapTier(run.depth));
    gear[slot] = gearOf(run, better)?.id ?? id;
  };
  give("weapon");
  const weapon = gearOf(run, gear.weapon);
  // A weapon for both hands, or none, leaves no hand for the off hand.
  if (!weapon || handsFor(type, weapon) === 2) takeOff("offHand");
  else give("offHand");
  return {
    ...run,
    bag,
    party: run.party.map((c) => (c === member ? { ...changed, gear } : c)),
  };
}

/** Members who could advance in town now. */
export const canAdvance = (run: Run): Member[] =>
  run.party.filter((c) => advancesFor(run.library, c).length > 0);
