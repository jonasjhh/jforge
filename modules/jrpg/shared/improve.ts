import {
  effectSummary,
  strengthsOf,
  type Skill,
  type SkillEffect,
  type StatusDef,
} from "@jforge/rules/core";

// What improving a skill does, one rule for each kind of skill. A skill is
// at skill level 1 when unlocked; the talent tree (talents.ts) raises it.

/** The highest skill level of a skill that grows stronger. */
export const MAX_SKILL_LEVEL = 10;
/** What each skill level above 1 adds, as a share of the skill's strength. */
export const SKILL_LEVEL_SHARE = 0.1;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A multiplier made `by` times as strong, away from 1: x1.3 at 2 is x1.6.
 * One below 1 works as the division it is: x0.5 (divided by 2) at 2 is
 * divided by 3.
 */
export function strongerFactor(factor: number, by: number): number {
  return factor >= 1
    ? round(1 + (factor - 1) * by)
    : round(1 / (1 + (1 / factor - 1) * by));
}

type Modifier = Extract<SkillEffect, { type: "modify" }>["modifier"];

const modifierBy = (modifier: Modifier, by: number): Modifier => ({
  ...modifier,
  value:
    modifier.op === "mul"
      ? strongerFactor(modifier.value, by)
      : round(modifier.value * by),
  ...(modifier.less === undefined ? {} : { less: round(modifier.less * by) }),
});

/**
 * A status's power and strengths, `by` times as strong. A drawback, such as
 * the damage a Frenzy lets through, stays as it is. Null if it has neither.
 */
function statusBy(status: StatusDef, by: number): StatusDef | null {
  const stronger: Partial<StatusDef> = {};
  if (status.power > 0) stronger.power = round(status.power * by);
  for (const [name, factor] of Object.entries(strengthsOf(status))) {
    if (factor === undefined || factor === 1) continue;
    const helpsUnit = name === "taken" ? factor < 1 : factor > 1;
    if (helpsUnit === !status.harmful) {
      stronger[name as "dealt"] = strongerFactor(factor, by);
    }
  }
  return Object.keys(stronger).length > 0 ? { ...status, ...stronger } : null;
}

/** The effect `by` times as strong; null if there is nothing to strengthen. */
function effectBy(effect: SkillEffect, by: number): SkillEffect | null {
  const times = (n: number) => round(n * by);
  switch (effect.type) {
    case "damage":
      return {
        ...effect,
        power: times(effect.power),
        ...(effect.split ? { split: times(effect.split) } : {}),
        ...(effect.unravel ? { unravel: times(effect.unravel) } : {}),
      };
    case "strike":
      // A Garrote is all in the wound, which goes by the target's max HP.
      if (effect.leaves === "garrote") return null;
      if (effect.execute) return { ...effect, execute: times(effect.execute) };
      return { ...effect, power: times(effect.power) };
    case "heal":
    case "revive":
    case "shatter":
      return { ...effect, power: times(effect.power) };
    case "modify":
    case "sacrifice":
      return { ...effect, modifier: modifierBy(effect.modifier, by) };
    case "status": {
      const status = statusBy(effect.status, by);
      return status && { ...effect, status };
    }
    case "ground": {
      const ground = statusBy(effect.ground, by);
      return ground && { ...effect, ground };
    }
    case "reinforce":
      return {
        ...effect,
        factor: strongerFactor(effect.factor, by),
        least: Math.round(times(effect.least)),
      };
    case "prolong":
      return { ...effect, share: times(effect.share) };
    case "restoreMp":
      return { ...effect, amount: Math.round(times(effect.amount)) };
    case "shapeshift": {
      const { form } = effect;
      return {
        ...effect,
        form: {
          ...form,
          maxHp: strongerFactor(form.maxHp, by),
          attack: strongerFactor(form.attack, by),
          defence: strongerFactor(form.defence, by),
        },
      };
    }
    case "summon": {
      const { creature, attackPerMagic, magicPerMagic } = effect;
      const { stats } = creature;
      return {
        ...effect,
        creature: {
          ...creature,
          stats: {
            ...stats,
            maxHp: Math.round(stats.maxHp * by),
            attack: Math.round(stats.attack * by),
            magic: Math.round(stats.magic * by),
          },
        },
        ...(attackPerMagic ? { attackPerMagic: times(attackPerMagic) } : {}),
        ...(magicPerMagic ? { magicPerMagic: times(magicPerMagic) } : {}),
      };
    }
    default:
      return null;
  }
}

/**
 * How far a skill can be improved: to MAX_SKILL_LEVEL if it grows stronger,
 * else until it costs half its MP.
 */
export function maxSkillLevel(skill: Skill): number {
  return effectBy(skill.effect, 1)
    ? MAX_SKILL_LEVEL
    : 1 + Math.floor(skill.mpCost / 2);
}

/**
 * `skill` at a skill level: a tenth stronger for each above 1, or, with
 * nothing to strengthen, 1 MP cheaper. Its description then goes by its new
 * numbers.
 */
export function improvedSkill(skill: Skill, level: number): Skill {
  const steps = Math.min(level, maxSkillLevel(skill)) - 1;
  if (steps <= 0) return skill;
  const effect = effectBy(skill.effect, 1 + SKILL_LEVEL_SHARE * steps);
  const better: Skill = effect
    ? { ...skill, effect }
    : { ...skill, mpCost: skill.mpCost - steps };
  // A creature's own numbers aren't in the summary.
  const creature =
    effect?.type === "summon"
      ? `, HP and damage ×${round(1 + SKILL_LEVEL_SHARE * steps)}`
      : "";
  return {
    ...better,
    description: `Skill level ${steps + 1}: ${effectSummary(better)}${creature}.`,
  };
}
