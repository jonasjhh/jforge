import { type UnitDef, type Side } from "./types";
import {
  type DamageType,
  type Resistances,
  type Skill,
  type SkillEffect,
  type StatName,
} from "@jforge/rules/core";
import { type Hex } from "./hex";

// A fighter in autob's fight (fight.ts) and its numbers: the fight's
// timings and mana, what a fighter is, and its stats, reach and skills.

/** A tick is a tenth of a second; melee's game time 100 is one second. */
export const TICKS_PER_SECOND = 10;

export const GAME_TIME_PER_TICK = 10;

/** A fight still on after this long is a draw. */
export const FIGHT_TICKS = 30 * TICKS_PER_SECOND;

/** Ticks between attacks at speed 10; faster units attack more often. */
export const ATTACK_TICKS = 10;

const MIN_ATTACK_TICKS = 3;

/** Ticks a step to the next hex takes. */
export const MOVE_TICKS = 5;

/** Hexes a weapon reaches: melee next to it, ranged this far. */
export const RANGED_RANGE = 4;

export const MANA_PER_ATTACK = 10;

export const MANA_PER_HIT = 5;

/** Mana a skill needs: MANA_BASE + MANA_PER_MP x its MP cost. */
export const MANA_BASE = 30;

export const MANA_PER_MP = 5;

export const VARIANCE = 0.1;

/** A finisher's default HP threshold, as in melee. */
export const FINISH_BELOW = 0.3;

/** The effects autob's fight knows; skills with others are skipped. */
const SUPPORTED: SkillEffect["type"][] = [
  "strike",
  "damage",
  "heal",
  "modify",
  "status",
  "summon",
  "shatter",
];

const SUPPORTED_STATUSES = ["heal", "damage", "shield"];

export interface TimedModifier {
  name: string;
  stat: StatName;
  op: "add" | "mul";
  value: number;
  /** The tick it ends at. */
  until: number;
}

/** Heal or damage over time. */
export interface Ticking {
  name: string;
  amount: number;
  damageType?: DamageType;
  /** Ticks between two of its ticks. */
  every: number;
  next: number;
  left: number;
  harm: boolean;
}

export interface Fighter {
  id: string;
  name: string;
  side: Side;
  def: UnitDef;
  hex: Hex;
  hp: number;
  mana: number;
  /** Damage absorbed before HP. */
  shield: number;
  resistances: Resistances;
  /** The tick it may next attack, and next step. */
  attackAt: number;
  moveAt: number;
  targetId: string | null;
  /** Which of its castable skills comes next. */
  skillIndex: number;
  modifiers: TimedModifier[];
  ticking: Ticking[];
  /** A summon's caster, by id (the Geomancer's boulders). */
  ownerId?: string;
}

export type FightEvent =
  | { kind: "attack"; source: string; target: string }
  | { kind: "cast"; source: string; skill: string }
  | { kind: "damage"; target: string; amount: number }
  | { kind: "heal"; target: string; amount: number }
  | { kind: "fall"; target: string };

export interface Fight {
  tick: number;
  fighters: Fighter[];
  random: number;
  winner: Side | "draw" | null;
  /** What happened in the last tick. */
  events: FightEvent[];
}

/** A unit and where it starts, in arena hexes. */
export interface FightEntry {
  def: UnitDef;
  side: Side;
  hex: Hex;
}

/** A stat with its timed modifiers: adds first, then multiplies. */
export function statOf(f: Fighter, stat: StatName): number {
  let add = 0;
  let mul = 1;
  for (const m of f.modifiers) {
    if (m.stat !== stat) continue;
    if (m.op === "add") add += m.value;
    else mul *= m.value;
  }
  return Math.max(0, (f.def.stats[stat] + add) * mul);
}

export const maxHpOf = (f: Fighter) => f.def.stats.maxHp;

export function attackTicks(speed: number): number {
  if (speed <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(MIN_ATTACK_TICKS, Math.round((ATTACK_TICKS * 10) / speed));
}

export const rangeOf = (def: UnitDef) =>
  def.weapon.kind === "ranged" ? RANGED_RANGE : 1;

/** The skills a unit can cast here, in its own order. */
export function castable(def: UnitDef): Skill[] {
  return (def.skills ?? []).filter(
    (s) =>
      SUPPORTED.includes(s.effect.type) &&
      (s.effect.type !== "status" ||
        SUPPORTED_STATUSES.includes(s.effect.status.effect)),
  );
}

export const manaCost = (skill: Skill) =>
  MANA_BASE + MANA_PER_MP * skill.mpCost;
