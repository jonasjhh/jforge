import type { Gear, GearKind } from "@jforge/rules/core";
import { TOWN_NAMES } from "@jforge/content/jrpg";
import type { Member, Run } from "./run";
import { gearOf } from "./battles";
import { levelCleared } from "./level";
import { MAX_SKILLS, equippedSkills, knownSkills } from "./loadout";
import { gainXp } from "./progression";
import { gearTier } from "./world";

// The town after every level: the only place where the party levels up,
// changes gear and skills, and trades.

/** What plain gear costs, by kind; every tier adds as much again. */
export const GEAR_PRICE: Record<GearKind, number> = {
  weapon: 60,
  offHand: 45,
  head: 30,
  neck: 40,
  shoulders: 30,
  body: 50,
  hands: 25,
  belt: 25,
  legs: 35,
  feet: 25,
  ring: 40,
  trinket: 40,
};
/** The share of its price the shop pays for a piece. */
export const SELL_SHARE = 0.5;

/** Whether the party is in town. */
export const inTown = levelCleared;

/** The town after the level the run is on. */
export function townName(run: Run): string {
  return TOWN_NAMES[(run.seed + run.depth - 1) % TOWN_NAMES.length]!;
}

export function gearPrice(gear: Gear): number {
  return GEAR_PRICE[gear.slot] * (gearTier(gear.id) + 1);
}

export function sellPrice(gear: Gear): number {
  return Math.floor(gearPrice(gear) * SELL_SHARE);
}

/** Buys a piece from the shop's stock into the bag. */
export function buyGear(run: Run, gearId: string): Run {
  const gear = gearOf(run, gearId);
  const at = run.stock.indexOf(gearId);
  if (!inTown(run) || !gear || at < 0 || run.gold < gearPrice(gear)) return run;
  return {
    ...run,
    gold: run.gold - gearPrice(gear),
    stock: run.stock.filter((_, i) => i !== at),
    bag: [...run.bag, gearId],
  };
}

/** Sells a piece from the bag. */
export function sellGear(run: Run, gearId: string): Run {
  const gear = gearOf(run, gearId);
  const at = run.bag.indexOf(gearId);
  if (!inTown(run) || !gear || at < 0) return run;
  return {
    ...run,
    gold: run.gold + sellPrice(gear),
    bag: run.bag.filter((_, i) => i !== at),
  };
}

/** The level a member's experience pays for, once in town. */
export function levelWaiting(member: Member): number {
  return gainXp(member, 0).level;
}

/**
 * A member spends their experience on every level it pays for. Skills
 * learned on the way fill the places they have left.
 */
export function levelUp(run: Run, memberId: string): Run {
  const member = run.party.find((c) => c.id === memberId);
  if (!inTown(run) || !member || levelWaiting(member) <= member.level) {
    return run;
  }
  const grown: Member = { ...member, ...gainXp(member, 0) };
  const before = knownSkills(run.library, member);
  const learned = knownSkills(run.library, grown).filter(
    (s) => !before.some((b) => b.id === s.id),
  );
  const skills = [...equippedSkills(run.library, member), ...learned]
    .slice(0, MAX_SKILLS)
    .map((s) => s.id);
  return withMember(run, { ...grown, skills });
}

/**
 * Takes a skill into battle, or leaves it behind if it was coming. A
 * member takes at most MAX_SKILLS of those they know.
 */
export function toggleSkill(run: Run, memberId: string, skillId: string): Run {
  const member = run.party.find((c) => c.id === memberId);
  if (!inTown(run) || !member) return run;
  const equipped = equippedSkills(run.library, member).map((s) => s.id);
  if (equipped.includes(skillId)) {
    const skills = equipped.filter((id) => id !== skillId);
    return withMember(run, { ...member, skills });
  }
  const known = knownSkills(run.library, member).some((s) => s.id === skillId);
  if (!known || equipped.length >= MAX_SKILLS) return run;
  return withMember(run, { ...member, skills: [...equipped, skillId] });
}

const withMember = (run: Run, member: Member): Run => ({
  ...run,
  party: run.party.map((c) => (c.id === member.id ? member : c)),
});
