import { type Side } from "./types";
import { resistancesFor } from "@jforge/rules/core";
import { distance, neighbours, sameHex, type Hex } from "./hex";

import {
  FIGHT_TICKS,
  MOVE_TICKS,
  type Fighter,
  type Fight,
  type FightEntry,
  statOf,
  attackTicks,
  rangeOf,
} from "./fighter";
import {
  alive,
  isObstacle,
  type Work,
  byId,
  enemiesOf,
  nearest,
  damage,
  heal,
  attack,
} from "./fightWork";
import { tryCast } from "./fightSkills";

// Autob's own fight: real time in ticks, on the hex arena (see hex.ts).
// Every unit walks to the nearest enemy (a tie drawn from the seed) and
// keeps it as its target while it is in range; it attacks it whenever
// its attack is ready, and fills its mana by attacking and being hit; with full mana
// it casts its next skill instead. It fields the catalogue's designs (stats,
// weapons, skills) but none of the battle engine: only a subset of skill
// effects works here, the rest are skipped. Plain data, like melee's
// battle, so it can be stepped by the UI or run to the end at once.

export function createFight(entries: FightEntry[], seed: number): Fight {
  const fighters = entries.map(({ def, side, hex }, i): Fighter => ({
    id: `${side}-${i}-${def.id}`,
    name: def.name,
    side,
    def,
    hex,
    hp: def.stats.maxHp,
    mana: 0,
    shield: 0,
    resistances: resistancesFor(def),
    attackAt: attackTicks(def.stats.speed),
    moveAt: 0,
    targetId: null,
    skillIndex: 0,
    modifiers: [],
    ticking: [],
  }));
  return { tick: 0, fighters, random: seed >>> 0, winner: null, events: [] };
}

/**
 * The first step on a shortest way to any hex from which `f` reaches an
 * enemy; null when there is no way.
 */
function stepToward(w: Work, f: Fighter): Hex | null {
  const enemies = enemiesOf(w, f);
  const range = rangeOf(f.def);
  const taken = w.fighters.filter((o) => alive(o) && o !== f);
  const free = (h: Hex) => !taken.some((o) => sameHex(o.hex, h));
  const goal = (h: Hex) => enemies.some((e) => distance(h, e.hex) <= range);
  const key = (h: Hex) => `${h.col},${h.row}`;
  const seen = new Set([key(f.hex)]);
  let frontier: { hex: Hex; first: Hex }[] = neighbours(f.hex)
    .filter(free)
    .map((hex) => ({ hex, first: hex }));
  for (const n of frontier) seen.add(key(n.hex));
  while (frontier.length > 0) {
    const reached = frontier.find((n) => goal(n.hex));
    if (reached) return reached.first;
    const next: typeof frontier = [];
    for (const { hex, first } of frontier) {
      for (const h of neighbours(hex)) {
        if (seen.has(key(h)) || !free(h)) continue;
        seen.add(key(h));
        next.push({ hex: h, first });
      }
    }
    frontier = next;
  }
  return null;
}

function act(w: Work, f: Fighter) {
  // Speed 0 is an obstacle's: it never acts.
  if (!alive(f) || statOf(f, "speed") <= 0 || enemiesOf(w, f).length === 0) {
    return;
  }
  let target = byId(w, f.targetId);
  const inRange = (t: Fighter | undefined) =>
    t !== undefined && distance(f.hex, t.hex) <= rangeOf(f.def);
  if (!inRange(target)) {
    const near = nearest(w, f, enemiesOf(w, f));
    target = inRange(near) ? near : undefined;
    f.targetId = near?.id ?? null;
  }
  if (target) {
    if (w.tick < f.attackAt) return;
    f.attackAt = w.tick + attackTicks(statOf(f, "speed"));
    if (!tryCast(w, f)) attack(w, f, target);
    return;
  }
  if (w.tick < f.moveAt) return;
  const step = stepToward(w, f);
  if (step) {
    f.hex = step;
    f.moveAt = w.tick + MOVE_TICKS;
  }
}

function tickOver(w: Work, f: Fighter) {
  f.modifiers = f.modifiers.filter((m) => m.until > w.tick);
  for (const t of f.ticking) {
    if (t.next !== w.tick || !alive(f)) continue;
    if (t.harm) damage(w, f, t.amount, t.damageType ?? "poison");
    else heal(w, f, t.amount);
    t.left -= 1;
    t.next += t.every;
  }
  f.ticking = f.ticking.filter((t) => t.left > 0);
}

function winnerOf(fighters: Fighter[], tick: number): Fight["winner"] {
  // Boulders alone hold nothing.
  const standing = (side: Side) =>
    fighters.some((f) => f.side === side && alive(f) && !isObstacle(f));
  const player = standing("player");
  const enemy = standing("enemy");
  if (player && enemy) return tick >= FIGHT_TICKS ? "draw" : null;
  if (player) return "player";
  if (enemy) return "enemy";
  return "draw";
}

/** The fight one tick on; a finished fight stays as it is. */
export function step(fight: Fight): Fight {
  if (fight.winner) return fight;
  const w: Work = {
    tick: fight.tick + 1,
    fighters: fight.fighters.map((f) => ({
      ...f,
      hex: { ...f.hex },
      modifiers: [...f.modifiers],
      ticking: f.ticking.map((t) => ({ ...t })),
    })),
    random: fight.random,
    events: [],
  };
  for (const f of w.fighters) tickOver(w, f);
  // Boulders raised this tick act from the next.
  for (const f of [...w.fighters]) act(w, f);
  return {
    tick: w.tick,
    fighters: w.fighters,
    random: w.random,
    winner: winnerOf(w.fighters, w.tick),
    events: w.events,
  };
}

/** A fight played to its end. */
export function runFight(fight: Fight): Fight {
  let next = fight;
  while (!next.winner) next = step(next);
  return next;
}
