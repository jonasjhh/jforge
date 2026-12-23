import { canReach, exposedEnemies, reachableTargets } from "./reach";
import { isSpell } from "@jforge/rules/core";
import { isHidden } from "./stealth";
import { isPetrified } from "./petrify";
import { chargeBlock, charged } from "./charge";
import { blinkBlock, blinkTargets, blinked } from "./blink";
import { thrown } from "./thrown";
import { executeBlock } from "./execute";
import { guardianOf } from "./intercepting";
import { prolongable } from "./prolong";
import { rescueBlock } from "./rescue";
import { waveCells } from "./wave";
import { tauntBlock } from "./taunt";
import { formBlock, mpPrice } from "./shapeshift";
import {
  GRID_COLUMNS,
  GRID_ROWS,
  areaCells,
  cellOf,
  isCellOnGrid,
  unitAt,
} from "./grid";
import { effectiveStat, harmfulCount, isAlive, hasStatus } from "./stats";
import type { BattleState, Cell, Skill, Unit } from "./types";

// Aiming a skill: whether a unit can use it now and aimed where (its price,
// silence, reach, sides, what each effect needs of its target), where it
// can be aimed, the area it covers there and whom it hits.

/** Enough MP, and more HP than an HP cost (it may never be fatal). */
export function canAfford(unit: Unit, skill: Skill): boolean {
  return unit.mp >= mpPrice(unit, skill) && unit.hp > (skill.hpCost ?? 0);
}

/** Affordable, and not locked out by a form (Bear Form). */
export function canUseNow(unit: Unit, skill: Skill): boolean {
  return canAfford(unit, skill) && !formBlock(unit, skill);
}

/** Why `unit` cannot aim `skill` at `cell` right now, or null if it can. */
export function validateSkill(
  state: BattleState,
  unit: Unit,
  skill: Skill | undefined,
  cell: Cell,
): string | null {
  if (!skill) return "Unknown skill";
  if (isSpell(skill) && hasStatus(unit, "silence")) {
    return `${unit.name} is silenced and can't cast ${skill.name}`;
  }
  const locked = formBlock(unit, skill);
  if (locked) return locked;
  if (unit.mp < mpPrice(unit, skill)) return `Not enough MP for ${skill.name}`;
  if (!canAfford(unit, skill)) return `Not enough HP for ${skill.name}`;
  if (!isCellOnGrid(cell)) return "That cell is off the battlefield";
  if (skill.effect.type === "teleport") {
    if (cell.side !== unit.side) return "Move within your own side";
    if (unitAt(state, cell)) return "That cell is occupied";
    return null;
  }
  if (skill.effect.type === "ground") {
    // Any cell of the other side, empty or not: the ground burns, not a unit.
    if (cell.side === unit.side) return `${skill.name} goes on the enemy side`;
    return null;
  }
  if (skill.effect.type === "summon") {
    // An empty cell (on the caster's side unless anySide), or the cell of
    // one of the caster's own summons of that kind, which it replaces.
    const { creature, anySide } = skill.effect;
    if (!anySide && cell.side !== unit.side) return "Summon on your own side";
    const there = unitAt(state, cell);
    const ownKind =
      there?.summonedBy === unit.id &&
      there.defId === creature.id &&
      isAlive(there);
    if (there && !ownKind) return "That cell is occupied";
    return null;
  }
  if (skill.effect.type === "heave" || skill.effect.type === "prolong") {
    const target = unitAt(state, cell);
    if (!target || !isAlive(target)) return `${skill.name} needs a unit there`;
    if (target.side !== unit.side && isHidden(target)) {
      return `${target.name} can't be seen`;
    }
    if (
      target.side !== unit.side &&
      !exposedEnemies(state, unit, skill.ignoreCover).includes(target)
    ) {
      return `${target.name} is behind cover`;
    }
    if (skill.effect.type === "prolong") {
      const { statuses, modifiers } = prolongable(unit, target);
      return statuses.length + modifiers.length > 0
        ? null
        : `${target.name} has nothing to prolong`;
    }
    return null;
  }
  if (skill.effect.type === "shatter") {
    const boulder = unitAt(state, cell);
    if (
      !boulder ||
      !boulder.obstacle ||
      !isAlive(boulder) ||
      boulder.summonedBy !== unit.id
    ) {
      return `${skill.name} needs one of your boulders`;
    }
    return null;
  }
  if (skill.effect.type === "sacrifice") {
    const summoned = unitAt(state, cell);
    if (
      !summoned ||
      summoned.obstacle ||
      !isAlive(summoned) ||
      summoned.summonedBy !== unit.id
    ) {
      return `${skill.name} needs one of your summons`;
    }
    return null;
  }
  if (skill.effect.type === "revive") {
    const fallen = unitAt(state, cell);
    if (!fallen || fallen.side !== unit.side || fallen.obstacle) {
      return `${skill.name} needs a fallen ally`;
    }
    if (isAlive(fallen)) return `${fallen.name} is still standing`;
    return null;
  }
  if (skill.target === "any") return null;
  if (skill.frontRow && (cell.side === unit.side || cell.row !== 0)) {
    return `${skill.name} is aimed at the enemy front row`;
  }

  const target = unitAt(state, cell);
  if (!target) return `${skill.name} needs a target in that cell`;
  const sameSide = target.side === unit.side;
  if (target.obstacle && skill.target === "ally") {
    return `${skill.name} can't target a boulder`;
  }
  if ((skill.target === "ally" || skill.target === "self") && !sameSide) {
    return `${skill.name} targets an ally`;
  }
  if (skill.target === "enemy" && sameSide) {
    return `${skill.name} targets an enemy`;
  }
  if (!isAlive(target)) return "Target is knocked out";
  if (skill.effect.type === "strike" && skill.effect.execute) {
    const block = executeBlock(skill.effect.execute, target);
    if (block) return block;
  }
  if (
    skill.effect.type === "status" &&
    skill.effect.status.effect === "trueFlight" &&
    target.weapon.kind !== "ranged"
  ) {
    return `${target.name} holds no ranged weapon`;
  }
  if (skill.effect.type === "reinforce" && target.armour === undefined) {
    return `${target.name} wears no armour`;
  }
  if (
    skill.effect.type === "damage" &&
    skill.effect.unravel &&
    harmfulCount(target) === 0
  ) {
    return `${target.name} has no harmful effects`;
  }
  if (skill.target === "self" && target.id !== unit.id) {
    return `${skill.name} can only target its caster`;
  }
  if (!sameSide && skill.area === "single" && isHidden(target)) {
    return `${target.name} can't be seen`;
  }
  if (skill.notSelf && target.id === unit.id) {
    return `${skill.name} can't target its caster`;
  }
  if (skill.notFromFront && unit.position.row === 0) {
    return `${skill.name} can't be used while locked in hand-to-hand combat in the front row`;
  }
  if (skill.adjacent) {
    const dc = Math.abs(target.position.col - unit.position.col);
    const dr = Math.abs(target.position.row - unit.position.row);
    if (!sameSide || dc + dr !== 1) {
      return `${skill.name} needs a unit next to you`;
    }
  }
  if (skill.effect.type === "rescue") return rescueBlock(state, unit, target);
  if (
    skill.effect.type === "restoreMp" &&
    target.mp >= effectiveStat(target, "maxMp")
  ) {
    return `${target.name}'s MP is already full`;
  }
  if (skill.effect.type === "rewind" && target.hp >= target.rewindHp) {
    return `${target.name} has lost no HP since its last turn`;
  }
  if (skill.effect.type === "gauge") {
    if (target.casting) return `${target.name} is busy casting`;
    if (isPetrified(target)) return `${target.name} is turned to stone`;
    if (state.ready.includes(target.id))
      return `${target.name} is already ready`;
  }
  // A charge reaches from the front row it runs to, a blink from the
  // front-row cell in its target's column, past cover, and a throw as a
  // bow does.
  const strike = skill.effect.type === "strike" ? skill.effect : undefined;
  const striker = strike?.advance
    ? charged(unit)
    : strike?.blink
      ? blinked(unit, target)
      : strike?.thrown
        ? thrown(unit)
        : unit;
  const blocked = strike?.advance
    ? chargeBlock(state, unit)
    : strike?.blink
      ? blinkBlock(state, unit, target)
      : null;
  if (blocked) return blocked;
  if (
    strike &&
    skill.area !== "wave" &&
    !canReach(state, striker, target, {
      ignoreCover: skill.ignoreCover || strike.blink,
    })
  ) {
    return "Target is out of reach";
  }
  if (
    !sameSide &&
    skill.area === "single" &&
    skill.effect.type !== "strike" &&
    !exposedEnemies(state, unit, skill.ignoreCover).includes(target)
  ) {
    return `${target.name} is behind cover`;
  }
  if (!sameSide && skill.area === "single") {
    // Taunting enemies must be singled out while they can be.
    const candidates = strike?.blink
      ? blinkTargets(state, unit)
      : strike
        ? reachableTargets(state, striker, {
            ignoreCover: skill.ignoreCover,
          })
        : exposedEnemies(state, unit, skill.ignoreCover);
    return tauntBlock(candidates, target);
  }
  return null;
}

/** Every cell `unit` may aim `skill` at (empty if it cannot afford it). */
export function skillCells(
  state: BattleState,
  unit: Unit,
  skill: Skill,
): Cell[] {
  const cells: Cell[] = [];
  for (const side of ["enemy", "player"] as const) {
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLUMNS; col++) {
        const cell = { side, col, row };
        if (validateSkill(state, unit, skill, cell) === null) cells.push(cell);
      }
    }
  }
  return cells;
}

/**
 * The cells `unit`'s skill aimed at `cell` covers. A "reach" area is every
 * enemy the unit's weapon can reach right now; a "wave" rolls forward from
 * the unit (wave.ts).
 */
export function skillArea(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  cell: Cell,
): Cell[] {
  if (skill.area === "reach") {
    return reachableTargets(state, unit, {
      ignoreCover: skill.ignoreCover,
    }).map(cellOf);
  }
  if (skill.area === "wave") return waveCells(unit);
  return areaCells(cell, skill.area);
}

/**
 * The living units `unit`'s skill aimed at `cell` would hit, friend or foe.
 * Shatter destroys its boulder before the blast, so the boulder isn't one.
 */
export function skillVictims(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  cell: Cell,
): Unit[] {
  const spared = skill.effect.type === "shatter" ? unitAt(state, cell) : null;
  const victims = skillArea(state, unit, skill, cell).flatMap((c) => {
    const victim = unitAt(state, c);
    return victim && victim !== spared && isAlive(victim) ? [victim] : [];
  });
  const guardian = guardedHit(state, unit, skill, victims);
  return guardian ? [guardian] : victims;
}

/**
 * The guardian a single-target strike or damage spell lands on instead of
 * the one victim it was aimed at, or null if it lands as aimed.
 */
function guardedHit(
  state: BattleState,
  unit: Unit,
  skill: Skill,
  victims: Unit[],
): Unit | null {
  const { type } = skill.effect;
  if (skill.area !== "single" || (type !== "strike" && type !== "damage")) {
    return null;
  }
  const [aimed] = victims;
  return aimed && victims.length === 1 ? guardianOf(state, unit, aimed) : null;
}
