import { isHidden } from "./stealth";
import { forcedTargets } from "./taunt";
import { hasStatus, isAlive } from "./stats";
import type { BattleState, Unit } from "./types";

interface ReachOptions {
  /** Covered units count as exposed (a skill like Aimed Shot). */
  ignoreCover?: boolean;
}

/**
 * The enemies `attacker` can hit with its weapon.
 *
 * - Columns: weapons with a column limit reach that many columns on each
 *   side of the attacker's own column. Until units can move, a melee unit
 *   with no enemy in range may attack the nearest occupied column instead,
 *   so a battle can never get stuck.
 * - Depth: within a column, living units are counted from the front. A
 *   weapon with depth 1 reaches only the front-most; the rest are covered.
 *   An empty front cell leaves the unit behind it exposed. A ranged weapon
 *   under True Flight reaches past cover.
 */
export function reachableTargets(
  state: BattleState,
  attacker: Unit,
  { ignoreCover = false }: ReachOptions = {},
): Unit[] {
  const enemies = state.units.filter(
    (u) => u.side !== attacker.side && isAlive(u),
  );
  const { columns } = attacker.weapon;
  const flies =
    attacker.weapon.kind === "ranged" && hasStatus(attacker, "trueFlight");
  const depth = ignoreCover || flies ? "any" : attacker.weapon.depth;

  const exposed = enemies.filter((target) => {
    if (depth === "any") return true;
    const inFront = enemies.filter(
      (u) =>
        u.position.col === target.position.col &&
        u.position.row < target.position.row,
    ).length;
    return inFront < depth;
  });
  if (columns === "any") return exposed.filter((u) => !isHidden(u));

  const distance = (u: Unit) =>
    Math.abs(u.position.col - attacker.position.col);
  // Hidden units still cover what's behind them, but can't be picked.
  const visible = exposed.filter((u) => !isHidden(u));
  const inRange = visible.filter((u) => distance(u) <= columns);
  if (inRange.length > 0 || visible.length === 0) return inRange;

  const nearest = Math.min(...visible.map(distance));
  return visible.filter((u) => distance(u) === nearest);
}

/**
 * The enemies `unit` may single out with a skill that isn't a weapon
 * strike: every visible one in any column, but only the front-most in each
 * (as a bow sees them), unless `ignoreCover`.
 */
export function exposedEnemies(
  state: BattleState,
  unit: Unit,
  ignoreCover = false,
): Unit[] {
  const enemies = state.units.filter((u) => u.side !== unit.side && isAlive(u));
  return enemies.filter(
    (target) =>
      !isHidden(target) &&
      (ignoreCover ||
        !enemies.some(
          (u) =>
            u.position.col === target.position.col &&
            u.position.row < target.position.row,
        )),
  );
}

export function canReach(
  state: BattleState,
  attacker: Unit,
  target: Unit,
  options: ReachOptions = {},
): boolean {
  return reachableTargets(state, attacker, options).some(
    (u) => u.id === target.id,
  );
}

/**
 * The enemies `attacker` may single out with a weapon attack: those it can
 * reach, narrowed to the taunting ones while any of them is in reach.
 */
export function attackTargets(
  state: BattleState,
  attacker: Unit,
  options: ReachOptions = {},
): Unit[] {
  return forcedTargets(reachableTargets(state, attacker, options));
}
