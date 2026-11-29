import {
  resistancesFor,
  type Skill,
  type SkillEffect,
} from "@jforge/rules/core";
import { distance, neighbours, sameHex, type Hex } from "./hex";

import {
  GAME_TIME_PER_TICK,
  FINISH_BELOW,
  type Fighter,
  statOf,
  maxHpOf,
  rangeOf,
  castable,
  manaCost,
} from "./fighter";
import {
  alive,
  type Work,
  byId,
  enemiesOf,
  alliesOf,
  bouldersOf,
  nearest,
  mostHurt,
  heal,
  physical,
  magical,
} from "./fightWork";

// Skills in autob's fight (fight.ts): whom a skill aims at and hits, what
// each supported effect does, and the Geomancer's boulders.

/** Who a skill hits, centred on `target`. */
function area(w: Work, f: Fighter, skill: Skill, target: Fighter): Fighter[] {
  if (skill.effect.type === "shatter") {
    // Friend or foe: everyone next to the boulder.
    return w.fighters.filter(
      (o) => alive(o) && o !== target && distance(o.hex, target.hex) === 1,
    );
  }
  if (skill.effect.type === "summon") return [target];
  const side = w.fighters.filter((o) => o.side === target.side && alive(o));
  switch (skill.area) {
    case "plus":
    case "near":
    case "square":
      return side.filter((o) => distance(o.hex, target.hex) <= 1);
    case "line":
      return side.filter(
        (o) =>
          o === target ||
          (distance(o.hex, target.hex) === 1 &&
            distance(f.hex, o.hex) === distance(f.hex, target.hex) + 1),
      );
    case "row":
      return side.filter((o) => o.hex.row === target.hex.row);
    case "reach":
      return side.filter((o) => distance(f.hex, o.hex) <= rangeOf(f.def));
    default:
      return [target];
  }
}

const helps = (effect: SkillEffect) =>
  effect.type === "heal" ||
  (effect.type === "modify" && !effect.modifier.harmful) ||
  (effect.type === "status" && !effect.status.harmful);

/** Whom a skill aims at; undefined when there is nobody to aim at. */
function aimOf(w: Work, f: Fighter, skill: Skill): Fighter | undefined {
  // Shatter blows up the oldest of its caster's boulders.
  if (skill.effect.type === "shatter") return bouldersOf(w, f)[0];
  if (skill.target === "self") return f;
  const friendly =
    skill.target === "ally" || (skill.target === "any" && helps(skill.effect));
  if (friendly) {
    const allies = alliesOf(w, f).filter((a) => !skill.notSelf || a !== f);
    return mostHurt(allies);
  }
  const current = byId(w, f.targetId);
  const target = current ?? nearest(w, f, enemiesOf(w, f));
  return target && distance(f.hex, target.hex) <= rangeOf(f.def)
    ? target
    : undefined;
}

function apply(w: Work, f: Fighter, skill: Skill, target: Fighter) {
  const effect = skill.effect;
  switch (effect.type) {
    case "strike": {
      const below = effect.finishBelow ?? FINISH_BELOW;
      const finishing =
        effect.finisher && target.hp / maxHpOf(target) < below
          ? effect.finisher
          : 1;
      physical(w, f, target, effect.power * finishing, effect.armourPierce);
      return;
    }
    case "damage": {
      const dealt = magical(w, f, target, effect.power, effect.element);
      if (effect.drain) heal(w, f, dealt * effect.drain);
      return;
    }
    case "heal":
      heal(
        w,
        target,
        effect.power *
          (effect.of === "maxHp" ? maxHpOf(target) : statOf(f, "magic")),
      );
      return;
    case "modify": {
      const m = effect.modifier;
      target.modifiers = [
        ...target.modifiers.filter((o) => o.name !== m.name),
        {
          name: m.name,
          stat: m.stat,
          op: m.op,
          value: m.value,
          until: w.tick + Math.round(m.duration / GAME_TIME_PER_TICK),
        },
      ];
      return;
    }
    case "shatter":
      magical(w, f, target, effect.power, effect.element);
      return;
    case "status": {
      const s = effect.status;
      const amount = s.power * statOf(f, s.stat);
      if (s.effect === "shield") {
        target.shield = Math.max(target.shield, Math.round(amount));
        return;
      }
      const every = Math.max(1, Math.round(s.interval / GAME_TIME_PER_TICK));
      target.ticking = [
        ...target.ticking.filter((t) => t.name !== s.name),
        {
          name: s.name,
          amount,
          damageType: s.damageType,
          every,
          next: w.tick + every,
          left: s.ticks,
          harm: s.effect === "damage",
        },
      ];
      return;
    }
  }
}

/** Casts the next skill if the mana is there and it has a target. */
export function tryCast(w: Work, f: Fighter): boolean {
  const skills = castable(f.def);
  if (skills.length === 0) return false;
  const skill = skills[f.skillIndex % skills.length]!;
  if (f.mana < manaCost(skill)) return false;
  const target = aimOf(w, f, skill);
  if (!target) {
    // With no boulder to shatter, it raises one first.
    if (skill.effect.type === "shatter") f.skillIndex += 1;
    return false;
  }
  if (skill.effect.type === "summon") {
    const hex = boulderHex(w, f, target);
    if (!hex) return false;
    w.events.push({ kind: "cast", source: f.id, skill: skill.name });
    f.mana = 0;
    f.skillIndex += 1;
    raise(w, f, skill.effect, hex);
    return true;
  }
  w.events.push({ kind: "cast", source: f.id, skill: skill.name });
  f.mana = 0;
  f.skillIndex += 1;
  for (const hit of area(w, f, skill, target)) apply(w, f, skill, hit);
  if (skill.effect.type === "shatter") {
    target.hp = 0;
    w.events.push({ kind: "fall", target: target.id });
  }
  return true;
}

type Summon = Extract<SkillEffect, { type: "summon" }>;

/**
 * Where a boulder goes: a free hex next to the caster's target, nearest
 * the caster, so a Shatter catches the target. Null when none is free.
 */
function boulderHex(w: Work, f: Fighter, target: Fighter): Hex | null {
  const free = neighbours(target.hex).filter(
    (h) => !w.fighters.some((o) => alive(o) && sameHex(o.hex, h)),
  );
  if (free.length === 0) return null;
  return free.reduce((best, h) =>
    distance(f.hex, h) < distance(f.hex, best) ? h : best,
  );
}

/** Puts the summon in; past its limit, the oldest crumbles. */
function raise(w: Work, f: Fighter, effect: Summon, hex: Hex) {
  const mine = bouldersOf(w, f);
  if (mine.length >= (effect.limit ?? 1)) {
    mine[0]!.hp = 0;
    w.events.push({ kind: "fall", target: mine[0]!.id });
  }
  const def = effect.creature;
  w.fighters.push({
    id: `${f.id}-${def.id}-${w.tick}`,
    name: def.name,
    side: f.side,
    def,
    hex: { ...hex },
    hp: def.stats.maxHp,
    mana: 0,
    shield: 0,
    resistances: resistancesFor(def),
    attackAt: Number.POSITIVE_INFINITY,
    moveAt: Number.POSITIVE_INFINITY,
    targetId: null,
    skillIndex: 0,
    modifiers: [],
    ticking: [],
    ownerId: f.id,
  });
}
