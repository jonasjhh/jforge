import type { Library, Skill } from "@jforge/rules/core";
import type { CombatantDef } from "@jforge/battle";
import type { Member } from "./run";
import { levelledDef } from "./growth";
import { improvedSkill } from "./improve";
import { skillLevels } from "./talents";

// The skills a member takes into battle, of those they know.

/** Skills a member takes into battle, at most. */
export const MAX_SKILLS = 4;

/** `member` with every skill they know. */
function learnedDef(library: Library, member: Member): CombatantDef | null {
  const def = levelledDef(library, member, member.level, member.past);
  const levels = skillLevels(member);
  if (!def || !levels) return def;
  const skills = Object.entries(levels).flatMap(([id, level]) => {
    const skill = def.skills?.find((s) => s.id === id);
    return skill ? [improvedSkill(skill, level)] : [];
  });
  return { ...def, skills };
}

/** `def` with only the skills `member` takes: their choice, or the first. */
function withChosenSkills(def: CombatantDef, member: Member): CombatantDef {
  const known = def.skills ?? [];
  const chosen = member.skills
    ? member.skills.flatMap((id) => known.find((s) => s.id === id) ?? [])
    : known;
  return { ...def, skills: chosen.slice(0, MAX_SKILLS) };
}

/**
 * A party member as melee fights with it at its level (see growth.ts),
 * with the skills it takes of those it has unlocked, as improved
 * (talents.ts).
 */
export function memberDef(
  library: Library,
  member: Member,
): CombatantDef | null {
  const def = learnedDef(library, member);
  return def && withChosenSkills(def, member);
}

/** Every skill a member knows, at its skill level, in the order unlocked. */
export function knownSkills(library: Library, member: Member): Skill[] {
  return learnedDef(library, member)?.skills ?? [];
}

/** The skills a member takes into battle. */
export function equippedSkills(library: Library, member: Member): Skill[] {
  return memberDef(library, member)?.skills ?? [];
}
