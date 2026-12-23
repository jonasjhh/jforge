import { defenceFactor } from "@jforge/rules/core";
import { expectedPhysicalDamage, resistance, wouldKnockOut } from "./damage";
import { extraTicks, prolongable } from "./prolong";
import { attackTargets } from "./reach";
import { effectiveStat, isAlive } from "./stats";
import { GAUGE_FULL } from "./timeline";
import {
  HEAL_WEIGHT,
  OVER_TIME,
  SUPPORT_VALUE,
  healValue,
  hitValue,
} from "./aiValues";
import type { BattleState, Skill, Status, StatusDef, Unit } from "./types";

// What meddling with the effects already on a unit is worth to the AI (the
// Enchanter's Prolong and Unravel), and an illusion to take a blow
// and an Arcane Edge.

/** What `count` ticks of `status` on `bearer` are worth; half a buff if none. */
function ticksValue(
  unit: Unit,
  bearer: Unit,
  status: Status,
  count: number,
): number {
  const total = status.amount * count;
  if (status.effect === "heal") return OVER_TIME * healValue(bearer, total);
  if (status.effect !== "damage") return SUPPORT_VALUE / 2;
  const multiplier = status.damageType
    ? resistance(bearer, status.damageType)
    : 1;
  return OVER_TIME * hitValue(unit.targeting, unit, bearer, total * multiplier);
}

/** The effects that would last longer: half a buff each, or their ticks. */
export function prolongValue(unit: Unit, target: Unit, share: number): number {
  const { statuses, modifiers } = prolongable(unit, target);
  return statuses.reduce(
    (sum, s) => sum + ticksValue(unit, target, s, extraTicks(s, share)),
    (modifiers.length * SUPPORT_VALUE) / 2,
  );
}

/**
 * What a hit of `amount` that ends the harmful effects on `foe` gives up by
 * it (Unravel); nothing if it knocks the foe out.
 */
export function unravelLoss(
  unit: Unit,
  foe: Unit,
  effect: Skill["effect"],
  amount: number,
): number {
  if (effect.type !== "damage" || !effect.unravel) return 0;
  if (wouldKnockOut(foe, amount)) return 0;
  const modifiers = foe.modifiers.filter((m) => m.harmful).length;
  return foe.statuses
    .filter((s) => s.harmful)
    .reduce(
      (sum, s) => sum + ticksValue(unit, foe, s, s.ticksLeft),
      (modifiers * SUPPORT_VALUE) / 2,
    );
}

/**
 * An illusion is worth the hardest blow a foe's weapon would land on
 * `ally`, as that much healing, and more the more the ally is hurt.
 */
export function mirrorValue(state: BattleState, ally: Unit): number {
  const worst = Math.max(
    0,
    ...state.units
      .filter((u) => u.side !== ally.side && isAlive(u) && !u.obstacle)
      .map((foe) => expectedPhysicalDamage(foe, ally) / ally.base.maxHp),
  );
  const hurt = 1 - ally.hp / ally.base.maxHp;
  return HEAL_WEIGHT * Math.min(1, worst) * (1 + hurt);
}

/** Weapon blows the AI expects its side to land on one foe for a while. */
const BLOWS_ON_ONE = 5;

/**
 * Lowering `foe`'s defence to `factor` of it is worth what the blows to
 * come would gain by it, a plain attack each; so most on heavy armour.
 */
export function brittleValue(foe: Unit, factor: number): number {
  const now = effectiveStat(foe, "defence");
  const gain = defenceFactor(now * factor) / defenceFactor(now) - 1;
  return SUPPORT_VALUE * Math.min(1.5, BLOWS_ON_ONE * gain);
}

/** What an Arcane Edge is worth to the AI for each turn its bearer gets. */
const EDGE_TURN_VALUE = 0.4;

/**
 * An Arcane Edge is worth the turns `ally` gets while it lasts, if it
 * fights with its weapon and has someone to hit; half on a summon, which
 * may not last.
 */
export function edgeValue(
  state: BattleState,
  ally: Unit,
  status: StatusDef,
): number {
  if (effectiveStat(ally, "magic") > effectiveStat(ally, "attack")) return 0;
  if (attackTargets(state, ally).length === 0) return 0;
  const turns = (status.interval * effectiveStat(ally, "speed")) / GAUGE_FULL;
  return EDGE_TURN_VALUE * turns * (ally.summonedBy ? 0.5 : 1);
}
