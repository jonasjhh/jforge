import { DEFENCE_K } from "./types";
import { type DamageType } from "@jforge/rules/core";
import { distance } from "./hex";
import { nextRandom } from "./random";

import {
  MANA_PER_ATTACK,
  MANA_PER_HIT,
  VARIANCE,
  type Fighter,
  type FightEvent,
  statOf,
  maxHpOf,
} from "./fighter";

// A fight worked on within one tick (fight.ts): who is who, the seed's
// rolls, and attacks, damage and healing.

export const alive = (f: Fighter) => f.hp > 0;

/** A boulder: it takes up its hex and can be hit, but is no fighter. */
export const isObstacle = (f: Fighter) => !!f.def.obstacle;

/** A fight, worked on in place within one tick. */
export interface Work {
  tick: number;
  fighters: Fighter[];
  random: number;
  events: FightEvent[];
}

function roll(w: Work): number {
  const { value, state } = nextRandom(w.random);
  w.random = state;
  return value;
}

export const byId = (w: Work, id: string | null) =>
  w.fighters.find((f) => f.id === id && alive(f));

export const enemiesOf = (w: Work, f: Fighter) =>
  w.fighters.filter((o) => o.side !== f.side && alive(o));

export const alliesOf = (w: Work, f: Fighter) =>
  w.fighters.filter((o) => o.side === f.side && alive(o) && !isObstacle(o));

/** The living boulders `f` raised, oldest first. */
export const bouldersOf = (w: Work, f: Fighter) =>
  w.fighters.filter((o) => o.ownerId === f.id && alive(o));

/**
 * The nearest of `among` to `f`; a tie is drawn from the fight's seed, so
 * the same fight picks the same one.
 */
export function nearest(
  w: Work,
  f: Fighter,
  among: Fighter[],
): Fighter | undefined {
  if (among.length === 0) return undefined;
  const closest = Math.min(...among.map((o) => distance(f.hex, o.hex)));
  const tied = among
    .filter((o) => distance(f.hex, o.hex) === closest)
    .sort((a, b) => a.id.localeCompare(b.id));
  return tied.length === 1 ? tied[0] : tied[Math.floor(roll(w) * tied.length)];
}

export const mostHurt = (among: Fighter[]) =>
  [...among].sort(
    (a, b) => a.hp / maxHpOf(a) - b.hp / maxHpOf(b) || a.id.localeCompare(b.id),
  )[0];

export function damage(
  w: Work,
  target: Fighter,
  amount: number,
  type: DamageType,
): number {
  const multiplier = target.resistances[type] ?? 1;
  if (multiplier === 0 || !alive(target)) return 0;
  const variance = 1 - VARIANCE + roll(w) * VARIANCE * 2;
  let left = Math.max(1, Math.round(amount * multiplier * variance));
  const dealt = left;
  const absorbed = Math.min(target.shield, left);
  target.shield -= absorbed;
  left -= absorbed;
  target.hp = Math.max(0, target.hp - left);
  target.mana += MANA_PER_HIT;
  w.events.push({ kind: "damage", target: target.id, amount: dealt });
  if (!alive(target)) w.events.push({ kind: "fall", target: target.id });
  return dealt;
}

export function heal(w: Work, target: Fighter, amount: number) {
  if (!alive(target)) return;
  const healed = Math.min(Math.round(amount), maxHpOf(target) - target.hp);
  target.hp += healed;
  if (healed > 0)
    w.events.push({ kind: "heal", target: target.id, amount: healed });
}

/** A physical hit at `power`: attack x K / (K + defence). */
export function physical(
  w: Work,
  source: Fighter,
  target: Fighter,
  power: number,
  pierce = 0,
): number {
  const defence = statOf(target, "defence") * (1 - pierce);
  const raw =
    statOf(source, "attack") * power * (DEFENCE_K / (DEFENCE_K + defence));
  return damage(w, target, raw, source.def.weapon.damageType);
}

/** A magical hit at `power`: magic x K / (K + spirit). */
export function magical(
  w: Work,
  source: Fighter,
  target: Fighter,
  power: number,
  type: DamageType,
): number {
  const spirit = statOf(target, "spirit");
  const raw =
    statOf(source, "magic") * power * (DEFENCE_K / (DEFENCE_K + spirit));
  return damage(w, target, raw, type);
}

export function attack(w: Work, f: Fighter, target: Fighter) {
  w.events.push({ kind: "attack", source: f.id, target: target.id });
  physical(w, f, target, 1);
  f.mana += MANA_PER_ATTACK;
}
