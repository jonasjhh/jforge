import { expectedPhysicalDamage } from "./damage";
import { previewDamage } from "./preview";
import { isRooted } from "./stoneSkin";
import { chainTarget } from "./chain";
import { defenceFactor, isSpell, strengthsOf } from "@jforge/rules/core";
import { pushDestination } from "./push";
import { healAmount } from "./skills";
import { skillCells, skillVictims } from "./skillAim";
import {
  brittleValue,
  edgeValue,
  flightValue,
  mirrorValue,
  prolongValue,
  unravelLoss,
} from "./aiEffectValues";
import { effectiveStat, isAlive, hasStatus } from "./stats";
import { GAUGE_FULL } from "./timeline";
import { findSkill } from "./units";
import type {
  BattleState,
  Cell,
  Skill,
  StatusDef,
  TargetingProfile,
  Unit,
} from "./types";

import {
  SUPPORT_VALUE,
  HEAL_WEIGHT,
  CAST_DISCOUNT,
  GAUGE_WEIGHT,
  hitValue,
  healValue,
  skillCost,
} from "./aiValues";
import {
  statusValue,
  bombValue,
  groundLoss,
  groundValue,
  sacrificeValue,
  tauntValue,
  interceptValue,
  parryValue,
  spearsValue,
  closeRanksValue,
  soulLinkValue,
} from "./aiStatusValues";
import { expectedSpearing } from "./spearHit";
import { charged } from "./charge";
import {
  burnValue,
  chillValue,
  staggerValue,
  strikeExtra,
  mendValue,
} from "./aiStrikeValues";
import {
  rescueValue,
  restoreMpValue,
  reviveValue,
  summonValue,
} from "./aiSupportValues";

// How the AI values a skill: what its effect on each victim is worth to
// the caster's side (aiValues.ts and the files of values beside it), less
// its price; and the best skill to use now.

/**
 * Petrify on `foe`: the share of an ally's HP its weapon would take in the
 * turns it loses (valued like that much healing), minus what the caster's
 * next blow loses on stone at half (a knockout put off counts), plus a
 * broken cast. Low or negative for a foe about to fall, so the AI
 * finishes it instead.
 */
function petrifyValue(
  state: BattleState,
  p: TargetingProfile,
  unit: Unit,
  foe: Unit,
  status: StatusDef,
): number {
  const duration = status.interval * status.ticks;
  const turns = (duration * effectiveStat(foe, "speed")) / GAUGE_FULL;
  let worst = 0;
  for (const ally of state.units) {
    if (ally.side !== unit.side || ally.obstacle || !isAlive(ally)) continue;
    const share = expectedPhysicalDamage(foe, ally) / ally.base.maxHp;
    worst = Math.max(worst, Math.min(1, share));
  }
  const plain = expectedPhysicalDamage(unit, foe);
  const softened =
    hitValue(p, unit, foe, plain) -
    hitValue(
      p,
      unit,
      foe,
      Math.round(plain * (strengthsOf(status).taken ?? 1)),
    );
  // Others can strike elsewhere meanwhile: only the caster's own next
  // blow on the stone counts against it.
  return HEAL_WEIGHT * worst * turns - softened + castWorth(state, foe);
}

/**
 * A cast `foe` is in the middle of, broken: as much as the cast is worth
 * to its side (its price is already paid), at least SUPPORT_VALUE. Zero
 * if it is not casting.
 */
function castWorth(state: BattleState, foe: Unit): number {
  const cast = foe.casting && findSkill(foe, foe.casting.skillId);
  if (!foe.casting || !cast) return 0;
  const worth =
    skillValue(state, foe, cast, foe.casting.cell) + skillCost(foe, cast);
  return Math.max(SUPPORT_VALUE, worth);
}

/**
 * Silencing a foe is worth SUPPORT_VALUE if it has a spell it could cast,
 * and a spell it is in the middle of as much as that cast is worth to its
 * side (its price is already paid). Silence blocks spells only.
 */
function silenceValue(state: BattleState, foe: Unit): number {
  const usable = foe.skills.some((s) => isSpell(s) && s.mpCost <= foe.mp);
  const cast = foe.casting && findSkill(foe, foe.casting.skillId);
  const breaks = cast && isSpell(cast) ? castWorth(state, foe) : 0;
  return (usable ? SUPPORT_VALUE : 0) + breaks;
}

/**
 * A Garrote's silence on a foe it doesn't knock out and isn't silenced
 * already, as a silence is.
 */
function garroteSilenceValue(
  state: BattleState,
  victim: Unit,
  effect: Extract<Skill["effect"], { type: "strike" }>,
  amount: number,
): number {
  if (effect.leaves !== "garrote" || amount >= victim.hp) return 0;
  if (hasStatus(victim, "silence")) return 0;
  return silenceValue(state, victim);
}

/** How many times a strike (once) or a spell (`jumps`, default 1) jumps. */
function jumpsOf(effect: Skill["effect"]): number {
  return effect.type === "damage" ? (effect.jumps ?? 1) : 1;
}

/** What `jumps` jumps from `victim` at `share` of the power are worth. */
function jumpValue(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  victim: Unit,
  share: number,
  jumps: number,
): number {
  const hit = new Set([victim]);
  let from = victim;
  let value = 0;
  for (let i = 0; i < jumps; i++) {
    const next = chainTarget(state, from, hit);
    if (!next) break;
    const amount = (previewDamage(unit, next, skill, 1)?.amount ?? 0) * share;
    value += hitValue(unit.targeting, unit, next, amount);
    hit.add(next);
    from = next;
  }
  return value;
}

/** What the skill's effect on one victim is worth to the caster's side. */
/**
 * Filling an ally's gauge by `share` (Rally) is worth GAUGE_WEIGHT per full
 * gauge it gains; nothing for the caster, an ally casting or one ready.
 */
function hastenValue(
  state: BattleState,
  unit: Unit,
  ally: Unit,
  share: number,
): number {
  if (ally === unit || ally.casting || ally.obstacle) return 0;
  if (state.ready.includes(ally.id)) return 0;
  return GAUGE_WEIGHT * Math.min(share, 1 - ally.gauge / GAUGE_FULL);
}

/** Who a status is being put on, by whom, for valuing it. */
interface StatusCase {
  state: BattleState;
  p: TargetingProfile;
  unit: Unit;
  victim: Unit;
  status: StatusDef;
  friend: boolean;
}

/**
 * What putting up each status with a worth of its own is worth, when the
 * victim doesn't have it yet; the rest are valued by statusValue.
 */
const STATUS_VALUES: Partial<
  Record<StatusDef["effect"], (c: StatusCase) => number>
> = {
  taunt: (c) => tauntValue(c.state, c.victim),
  intercept: (c) => interceptValue(c.unit, c.victim),
  spearWall: (c) => spearsValue(c.state, c.victim),
  setSpears: (c) => spearsValue(c.state, c.victim),
  trueFlight: (c) => flightValue(c.state, c.victim, c.status),
  arcaneEdge: (c) => edgeValue(c.state, c.victim, c.status),
  mirrorImage: (c) => mirrorValue(c.state, c.victim),
  parry: (c) => parryValue(c.state, c.victim),
  soulLink: (c) => soulLinkValue(c.unit, c.victim),
  closeRanks: (c) => closeRanksValue(c.state, c.victim),
  silence: (c) => silenceValue(c.state, c.victim),
  petrify: (c) =>
    c.friend ? 0 : petrifyValue(c.state, c.p, c.unit, c.victim, c.status),
  // A bomb hurts whoever stands around it, so on a friend it costs.
  bomb: (c) =>
    (c.friend ? -1 : 1) * bombValue(c.state, c.p, c.unit, c.victim, c.status),
};

function victimValue(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  victim: Unit,
  shared: number,
  aim: Cell,
): number {
  // Obstacles don't fight: hurting or helping them changes nothing.
  if (victim.obstacle) return 0;
  const p = unit.targeting;
  const friend = victim.side === unit.side;
  const sign = friend ? 1 : -1;
  const effect = skill.effect;
  switch (effect.type) {
    case "strike":
    case "damage":
    case "shatter": {
      const amount =
        previewDamage(unit, victim, skill, shared, aim)?.amount ?? 0;
      const extra =
        effect.type === "damage"
          ? burnValue(victim, effect) +
            chillValue(victim, effect, amount) +
            staggerValue(victim, effect.stagger, amount) -
            unravelLoss(unit, victim, effect, amount)
          : effect.type === "strike"
            ? strikeExtra(p, unit, victim, effect, amount) +
              garroteSilenceValue(state, victim, effect, amount)
            : 0;
      const mend =
        effect.type === "strike" && effect.mend && !friend
          ? mendValue(state, unit, Math.min(amount, victim.hp) * effect.mend)
          : 0;
      // A drain heals the striker or caster, whoever it hits.
      const drain =
        (effect.type === "strike" || effect.type === "damage") && effect.drain
          ? healValue(unit, Math.min(amount, victim.hp) * effect.drain)
          : 0;
      // A jump hurts the weakest foes around the victim too.
      const jump =
        (effect.type === "strike" || effect.type === "damage") &&
        effect.chain &&
        !friend
          ? jumpValue(state, unit, skill, victim, effect.chain, jumpsOf(effect))
          : 0;
      return (
        -sign * (hitValue(p, unit, victim, amount) + extra) +
        mend +
        drain +
        jump
      );
    }
    case "heal":
      return sign * healValue(victim, healAmount(unit, victim, effect));
    case "status": {
      const kind = effect.status.effect;
      const worth = STATUS_VALUES[kind];
      if (worth) {
        // Putting up a status already up adds nothing.
        if (hasStatus(victim, kind)) return 0;
        return worth({ state, p, unit, victim, status: effect.status, friend });
      }
      if (effect.hasten && friend) {
        return (
          statusValue(p, unit, victim, effect.status, friend) / 2 +
          hastenValue(state, unit, victim, effect.hasten)
        );
      }
      return (
        statusValue(p, unit, victim, effect.status, friend) +
        (friend ? 0 : staggerValue(victim, effect.stagger, 0))
      );
    }
    case "modify": {
      const { modifier } = effect;
      if (victim.modifiers.some((m) => m.source === modifier.name)) return 0;
      if (
        modifier.harmful &&
        modifier.stat === "defence" &&
        modifier.op === "mul"
      ) {
        return -sign * brittleValue(victim, modifier.value, modifier.less);
      }
      return (modifier.harmful ? -sign : sign) * SUPPORT_VALUE;
    }
    case "reinforce": {
      if (victim.modifiers.some((m) => m.source === effect.name)) return 0;
      // Best on whoever the armour then spares the most.
      const now = effectiveStat(victim, "defence");
      const extra = (victim.armour ?? 0) * (effect.factor - 1);
      const then = now + Math.max(effect.least, extra);
      return SUPPORT_VALUE * (1.75 - defenceFactor(then) / defenceFactor(now));
    }
    case "prolong":
      return prolongValue(unit, victim, effect.share);
    case "cleanse": {
      const harmful =
        victim.statuses.filter((s) => s.harmful).length +
        victim.modifiers.filter((m) => m.harmful).length;
      return sign * SUPPORT_VALUE * harmful;
    }
    case "gauge":
      // An ally sooner is good, a foe later is good.
      return sign * GAUGE_WEIGHT * (effect.to - victim.gauge / GAUGE_FULL);
    case "heave": {
      // Pushing a melee foe back weakens its blows; nothing else is worth it.
      if (friend || victim.weapon.kind !== "melee" || isRooted(victim)) {
        return 0;
      }
      return pushDestination(state, victim, effect.rows)
        ? SUPPORT_VALUE / 2
        : 0;
    }
    case "rescue":
      return rescueValue(unit, victim);
    case "restoreMp":
      return restoreMpValue(victim);
    case "rewind":
      return sign * healValue(victim, victim.rewindHp - victim.hp);
    case "sacrifice":
      return sacrificeValue(unit, victim, effect.modifier.name);
    case "ground":
      return (
        -sign * groundValue(state, p, unit, skill.id, victim, effect.ground)
      );
    case "summon":
    case "teleport":
    case "revive":
    case "shapeshift":
      return 0;
  }
}

/**
 * How much using `skill` aimed at `cell` is worth to `unit`, after its MP
 * and HP cost. Positive means worth doing. Teleports are movement and are
 * worth only their cost here (see aiMove). Assumes the aim is valid.
 */
export function skillValue(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  cell: Cell,
): number {
  const effect = skill.effect;
  let value = 0;
  if (effect.type === "summon") value = summonValue(state, unit, effect, cell);
  else if (effect.type === "revive") {
    value = reviveValue(state, unit, effect.power, cell);
  } else if (effect.type !== "teleport") {
    const victims = skillVictims(state, unit, skill, cell);
    for (const victim of victims) {
      value += victimValue(state, unit, skill, victim, victims.length, cell);
    }
  }
  // A charge into a Spear Wall takes its free hit first.
  if (effect.type === "strike" && effect.advance) {
    const at = charged(unit).position;
    value -= healValue(unit, expectedSpearing(state, unit, at));
  }
  // A new ground puts out the caster's old one.
  if (effect.type === "ground") {
    value -= groundLoss(state, unit.targeting, unit, skill.id, effect.ground);
  }
  if (skill.castTime) value *= CAST_DISCOUNT;
  // Half a turn: twice the effect for the gauge it spends.
  if (skill.halfTurn) value *= 2;
  return value - skillCost(unit, skill);
}

interface SkillChoice {
  skill: Skill;
  cell: Cell;
  value: number;
}

/**
 * The most valuable skill `unit` can use now and where to aim it, or null
 * if no skill is worth its cost. Cells are tried in a fixed order, so the
 * first of equally good aims wins.
 */
export function bestSkill(state: BattleState, unit: Unit): SkillChoice | null {
  let best: SkillChoice | null = null;
  for (const skill of unit.skills) {
    for (const cell of skillCells(state, unit, skill)) {
      const value = skillValue(state, unit, skill, cell);
      if (value > 0 && (!best || value > best.value)) {
        best = { skill, cell, value };
      }
    }
  }
  return best;
}
