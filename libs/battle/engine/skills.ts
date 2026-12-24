import { summonsOf } from "./summons";
import { layGround } from "./ground";
import { applyDamage, magicalHit } from "./damage";
import { moveBy, pushDestination } from "./push";
import { breakStealth } from "./stealth";
import { drainInto } from "./strikeHit";
import { isRooted } from "./stoneSkin";
import { charge } from "./charge";
import { spearMover } from "./spearHit";
import { strengthOn } from "./strengths";
import { blink } from "./blink";
import { chainTarget } from "./chain";
import { answer, meleeReactions } from "./meleeReactions";
import { CHILL_SLOW } from "./chill";
import { stagger } from "./stagger";
import { rescue } from "./rescue";
import { mpPrice, shapeshift } from "./shapeshift";
import { mirrored } from "./mirrorImage";
import { prolong } from "./prolong";
import { unitAt } from "./grid";
import { applyModifier, applyStatus, cleanse, spellPower } from "./status";
import { GAUGE_FULL } from "./timeline";
import { effectiveStat, isAlive } from "./stats";
import { dropReady, findSkill, makeUnit, restoreHp, vanish } from "./units";
import type {
  BattleEvent,
  BattleState,
  Cell,
  Skill,
  SkillEffect,
  Unit,
} from "./types";

import { skillArea, skillVictims } from "./skillAim";
import { strike } from "./strike";

// Using a skill: paying for it, casting it now or starting a delayed cast,
// and what each kind of effect does when it lands.

/**
 * The HP a heal restores to `target`: power x the caster's magic, or power
 * x the target's max HP for a heal `of` max HP. At least 1.
 */
export function healAmount(
  caster: Unit,
  target: Unit,
  effect: Extract<SkillEffect, { type: "heal" }>,
): number {
  const scale =
    effect.of === "maxHp"
      ? effectiveStat(target, "maxHp")
      : effectiveStat(caster, "magic");
  // Rally: healing received on a rallied target.
  return Math.max(
    1,
    Math.round(effect.power * scale * strengthOn(target, "healed")),
  );
}

/**
 * Fills `target`'s gauge by `share` of a full one (Rally), capped at full.
 * A target casting or already ready gains nothing. A full gauge means it
 * acts next, right after `actor`'s turn ends.
 */
function hasten(
  state: BattleState,
  actor: Unit,
  target: Unit,
  share: number,
  events: BattleEvent[],
): void {
  if (!isAlive(target) || target.obstacle || target.casting) return;
  if (target === actor || state.ready.includes(target.id)) return;
  target.gauge = Math.min(GAUGE_FULL, target.gauge + share * GAUGE_FULL);
  events.push({ type: "gaugeChanged", unitId: target.id, gauge: target.gauge });
  if (target.gauge >= GAUGE_FULL) {
    state.ready.splice(state.ready[0] === actor.id ? 1 : 0, 0, target.id);
  }
}

/**
 * Uses a skill that has already been validated. An instant skill is paid
 * for and lands now; a delayed one is paid for and starts casting.
 */
export function castSkill(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  cell: Cell,
  events: BattleEvent[],
): void {
  unit.mp -= mpPrice(unit, skill);
  if (skill.hpCost) {
    unit.hp -= skill.hpCost;
    events.push({
      type: "hpPaid",
      unitId: unit.id,
      amount: skill.hpCost,
      hp: unit.hp,
    });
  }
  if (!skill.castTime) {
    applySkill(state, unit, skill, cell, events, false);
    return;
  }
  const area = skillArea(state, unit, skill, cell);
  const readyAt = state.time + skill.castTime;
  unit.casting = {
    skillId: skill.id,
    skillName: skill.name,
    cell,
    area,
    startedAt: state.time,
    readyAt,
  };
  events.push({
    type: "castStarted",
    unitId: unit.id,
    skillId: skill.id,
    skillName: skill.name,
    cell,
    area,
    readyAt,
    mp: unit.mp,
  });
}

/** Lands a delayed skill whose cast has finished. */
export function landCast(
  state: BattleState,
  unit: Unit,
  events: BattleEvent[],
): void {
  const casting = unit.casting;
  if (!casting) return;
  unit.casting = undefined;
  const skill = findSkill(unit, casting.skillId);
  if (skill) applySkill(state, unit, skill, casting.cell, events, true);
}

/** The skill's effect on everyone in its area, right now. */
function applySkill(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  cell: Cell,
  events: BattleEvent[],
  delayed: boolean,
): void {
  const aimedAt = unitAt(state, cell);
  events.push({
    type: "skill",
    unitId: unit.id,
    cell,
    area: skillArea(state, unit, skill, cell),
    skillId: skill.id,
    skillName: skill.name,
    mp: unit.mp,
    ...(aimedAt ? { targetId: aimedAt.id } : {}),
    ...(delayed ? { delayed: true } : {}),
  });

  if (skill.effect.type === "summon") {
    summon(state, unit, skill.effect, cell, events);
    return;
  }
  if (skill.effect.type === "ground") {
    layGround(state, unit, skill.id, skill.effect, cell, events);
    return;
  }
  if (skill.effect.type === "shatter") {
    const boulder = unitAt(state, cell);
    if (boulder) {
      vanish(boulder);
      events.push({ type: "shattered", unitId: boulder.id, byId: unit.id });
    }
    for (const target of skillVictims(state, unit, skill, cell)) {
      if (!isAlive(target)) continue;
      const hit = magicalHit(
        state,
        unit,
        target,
        skill.effect.power,
        skill.effect.element,
      );
      applyDamage(state, target, hit, events);
    }
    return;
  }
  if (skill.effect.type === "heave") {
    const target = unitAt(state, cell);
    if (target) {
      const to = isRooted(target)
        ? null
        : pushDestination(state, target, skill.effect.rows);
      if (to) moveBy(target, to, events);
      else events.push({ type: "unmoved", unitId: target.id });
    }
    return;
  }
  if (skill.effect.type === "revive") {
    // A delayed revive finds its ally already up (or gone): nothing happens.
    const fallen = unitAt(state, cell);
    if (fallen && !isAlive(fallen) && !fallen.vanished) {
      const scale =
        skill.effect.of === "maxHp"
          ? fallen.base.maxHp
          : effectiveStat(unit, "magic");
      revive(fallen, skill.effect.power * scale, events);
    }
    return;
  }
  if (skill.effect.type === "rescue") {
    if (aimedAt && isAlive(aimedAt)) rescue(state, unit, aimedAt, events);
    return;
  }
  if (skill.effect.type === "shapeshift") {
    shapeshift(unit, skill, skill.effect.form, events);
    return;
  }
  if (skill.effect.type === "sacrifice") {
    const summoned = unitAt(state, cell);
    if (!summoned || !isAlive(summoned) || summoned.summonedBy !== unit.id) {
      return;
    }
    const left = summoned.hp;
    vanish(summoned);
    dropReady(state, summoned.id);
    events.push({ type: "vanished", unitId: summoned.id });
    const amount = restoreHp(unit, left);
    events.push({ type: "heal", unitId: unit.id, amount, hp: unit.hp });
    applyModifier(state, unit, skill.effect.modifier, events);
    return;
  }
  if (skill.effect.type === "restoreMp") {
    const maxMp = effectiveStat(unit, "maxMp");
    const amount = Math.max(0, Math.min(skill.effect.amount, maxMp - unit.mp));
    unit.mp += amount;
    events.push({ type: "mpRestored", unitId: unit.id, amount, mp: unit.mp });
    return;
  }
  if (skill.effect.type === "teleport") {
    const from = { ...unit.position };
    unit.position = { col: cell.col, row: cell.row };
    events.push({
      type: "teleported",
      unitId: unit.id,
      from,
      to: { ...unit.position },
    });
    return;
  }
  // The first damaging action out of stealth is an ambush.
  const ambush =
    skill.effect.type === "damage" || skill.effect.type === "strike"
      ? breakStealth(unit, events)
      : 1;

  if (skill.effect.type === "strike" && skill.effect.advance) {
    charge(unit, events);
    // Running into a Spear Wall: a free hit first, and if it knocks the
    // charger out the charge ends there.
    spearMover(state, unit, events);
    if (!isAlive(unit)) return;
  }
  if (skill.effect.type === "strike" && skill.effect.blink && aimedAt) {
    blink(unit, aimedAt, events);
  }
  // A Fire Shield, Set Spears or a Parry the strike meets answers once,
  // at the end.
  const reactions = meleeReactions();
  // Victims are fixed before any effect lands, so order doesn't matter.
  const victims = skillVictims(state, unit, skill, cell);
  const guardian = victims[0];
  if (aimedAt && skill.area === "single" && guardian && guardian !== aimedAt) {
    events.push({ type: "intercepted", unitId: aimedAt.id, byId: guardian.id });
  }
  for (const target of victims) {
    // A shared blow (Soul Link, Close Ranks) may have felled it already.
    if (!isAlive(target)) continue;
    const effect = skill.effect;
    switch (effect.type) {
      case "heal": {
        const amount = restoreHp(target, healAmount(unit, target, effect));
        events.push({ type: "heal", unitId: target.id, amount, hp: target.hp });
        break;
      }
      case "rewind": {
        const amount = restoreHp(target, target.rewindHp - target.hp);
        events.push({ type: "heal", unitId: target.id, amount, hp: target.hp });
        break;
      }
      case "status":
        applyStatus(state, unit, target, effect.status, events);
        if (effect.stagger && isAlive(target) && !target.obstacle) {
          stagger(state, target, effect.stagger, events);
        }
        if (effect.hasten) hasten(state, unit, target, effect.hasten, events);
        break;
      case "cleanse":
        cleanse(target, events);
        break;
      case "modify":
        applyModifier(state, target, effect.modifier, events);
        break;
      case "reinforce": {
        const extra = (target.armour ?? 0) * (effect.factor - 1);
        applyModifier(
          state,
          target,
          {
            name: effect.name,
            stat: "defence",
            op: "add",
            value: Math.max(effect.least, Math.round(extra)),
            duration: effect.duration,
            harmful: false,
          },
          events,
        );
        break;
      }
      case "prolong":
        prolong(state, unit, target, effect.share, events);
        break;
      case "gauge":
        target.gauge = effect.to * GAUGE_FULL;
        events.push({
          type: "gaugeChanged",
          unitId: target.id,
          gauge: target.gauge,
        });
        // A full gauge means it acts next, right after this turn ends.
        if (target.gauge >= GAUGE_FULL && !state.ready.includes(target.id)) {
          state.ready.splice(state.ready[0] === unit.id ? 1 : 0, 0, target.id);
        }
        break;
      case "strike":
        strike(state, reactions, unit, target, skill, effect, ambush, events);
        break;
      case "damage": {
        if (mirrored(unit, target, events, skill)) break;
        const hit = magicalHit(
          state,
          unit,
          target,
          spellPower(effect, target, victims.length, unit, cell) * ambush,
          effect.element,
          effect.flat,
        );
        const suffered = applyDamage(state, target, hit, events);
        if (effect.unravel && isAlive(target)) cleanse(target, events, true);
        if (effect.chain)
          chainSpell(state, unit, target, effect, ambush, events);
        if (effect.chill && isAlive(target) && !target.obstacle) {
          applyModifier(state, target, CHILL_SLOW, events);
        }
        if (effect.stagger && isAlive(target) && !target.obstacle) {
          stagger(state, target, effect.stagger, events);
        }
        if (effect.burnMp && isAlive(target) && target.mp > 0) {
          const amount = Math.min(target.mp, effect.burnMp);
          target.mp -= amount;
          events.push({
            type: "mpBurned",
            unitId: target.id,
            amount,
            mp: target.mp,
          });
        }
        if (effect.drain && isAlive(unit)) {
          // Only damage that got through (not into a shield) is drained.
          drainInto(unit, suffered.lost, effect.drain, events);
        }
        break;
      }
    }
  }
  answer(state, reactions, unit, events);
}

/**
 * A spell's jumps from `target`: each to the weakest foe around the last
 * one hit that wasn't hit yet, at the chain's share of the power.
 */
function chainSpell(
  state: BattleState,
  unit: Unit,
  target: Unit,
  effect: Extract<SkillEffect, { type: "damage" }>,
  ambush: number,
  events: BattleEvent[],
): void {
  const hit = new Set([target]);
  let from = target;
  for (let i = 0; i < (effect.jumps ?? 1); i++) {
    const next = chainTarget(state, from, hit);
    if (!next) return;
    const power =
      spellPower(effect, next, 1, unit) * (effect.chain ?? 0) * ambush;
    applyDamage(
      state,
      next,
      magicalHit(state, unit, next, power, effect.element),
      events,
    );
    hit.add(next);
    from = next;
  }
}

/** Back on its feet with `amount` HP (at least 1), its turn starting over. */
function revive(unit: Unit, amount: number, events: BattleEvent[]): void {
  unit.hp = Math.min(unit.base.maxHp, Math.max(1, Math.round(amount)));
  unit.rewindHp = unit.hp;
  unit.gauge = 0;
  events.push({ type: "revived", unitId: unit.id, hp: unit.hp });
}

/**
 * Puts a new unit for the effect's creature in `cell`, controlled like the
 * caster. If the aimed cell holds one of the caster's summons of that kind,
 * it is replaced; otherwise, at its limit (or the caster's for all of its
 * creatures), the oldest one vanishes.
 */
function summon(
  state: BattleState,
  caster: Unit,
  effect: Extract<SkillEffect, { type: "summon" }>,
  cell: Cell,
  events: BattleEvent[],
): void {
  const { creature, attackPerMagic, magicPerMagic, total } = effect;
  const limit = total ?? effect.limit ?? 1;
  const mine = () => summonsOf(state, caster, effect);
  const remove = (old: Unit) => {
    vanish(old);
    dropReady(state, old.id);
    events.push({ type: "vanished", unitId: old.id });
  };
  const inCell = unitAt(state, cell);
  if (inCell?.summonedBy === caster.id) remove(inCell);
  // Oldest first: units are appended as they are summoned.
  while (mine().length >= limit) remove(mine()[0]!);

  state.summons += 1;
  const unit = makeUnit(
    creature,
    cell.side,
    { col: cell.col, row: cell.row },
    caster.control,
    `summon-${state.summons}`,
  );
  unit.summonedBy = caster.id;
  if (effect.taunts) unit.taunts = true;
  const magic = effectiveStat(caster, "magic");
  if (attackPerMagic) unit.base.attack = Math.round(magic * attackPerMagic);
  if (magicPerMagic) unit.base.magic = Math.round(magic * magicPerMagic);
  state.units.push(unit);
  events.push({ type: "summoned", unitId: unit.id, byId: caster.id, cell });
}
