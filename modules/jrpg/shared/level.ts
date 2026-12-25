import {
  blankCharacter,
  type Character,
  type Library,
} from "@jforge/rules/core";
import { TRAVELLER_NAMES } from "@jforge/content/jrpg";
import { createRandom } from "@jforge/battle";
import type { BattleRank, Encounter, Run, Stop } from "./run";
import { classStep, mapStep } from "./paths";
import { drawGear, plainGear } from "./gearDraw";
import { EARLY_LENGTHS, mapLength } from "./scaling";
import { shopStock } from "./shopStock";

// A level's map and travelling it: rows of stops on roads that split and
// merge.

/** Roads side by side on the map. */
export const LANES = 3;
/** Pieces to choose from where gear lies about. */
export const GEAR_CHOICES = 3;

type Find = "ally" | "gear" | "training";
const FINDS: Find[] = ["ally", "gear", "training"];
/** Rows that offer finds, at most; never two such rows in a row. */
export const FIND_ROWS = 6;
/** Chance that a battle row past the middle has a tougher fight on it. */
const ELITE_CHANCE = 0.35;

/**
 * A level's map. It starts at one easy battle and ends at one hard last
 * one; in between each row has two or three stops on roads that lead to
 * the neighbouring stops of the next row. Rows are either all battles
 * (past the middle, sometimes with a tougher one that pays double
 * gold) or offer finds: an ally, gear, training, each on a different road
 * and sometimes beside a battle. Find rows never follow each other. The
 * first maps are shorter, and may lack a tougher fight, but not an ally. The
 * same seed and depth give the same map.
 */
export function generateLevel(
  library: Library,
  party: Character[],
  seed: number,
  depth: number,
): Stop[][] {
  const random = createRandom(seed + depth * 7919);
  const roll = (n: number) => Math.floor(random() * n);
  const pick = <T>(items: readonly T[]): T => items[roll(items.length)]!;
  const take = <T>(items: T[]): T => items.splice(roll(items.length), 1)[0]!;
  const length = mapLength(depth, roll);

  const plain = plainGear(library);
  const gearId = () => drawGear(library, plain, depth, random);

  const offered = new Set(party.map((c) => c.id));
  const names = new Set([...library.characters, ...party].map((c) => c.name));
  // Travellers are as far along the class graph as the map expects.
  const step = mapStep(depth);
  const classes = library.archetypes.filter(
    (a) => a.kind === "class" && classStep(library, a.id) === step,
  );
  let fresh = 0;
  const ally = (): Encounter => {
    const known = library.characters.filter(
      (c) => classes.some((a) => a.id === c.archetypeId) && !offered.has(c.id),
    );
    let character: Character;
    if (known.length > 0) character = pick(known);
    else {
      const unused = TRAVELLER_NAMES.filter((n) => !names.has(n));
      const type = pick(classes);
      character = {
        ...blankCharacter(`ally-${depth}-${++fresh}`, type),
        name: unused.length > 0 ? pick(unused) : type.name,
      };
      names.add(character.name);
    }
    offered.add(character.id);
    return { kind: "ally", character };
  };
  const gear = (): Encounter => {
    const gearIds: string[] = [];
    for (
      let i = 0;
      i < GEAR_CHOICES * 3 && gearIds.length < GEAR_CHOICES;
      i++
    ) {
      const id = gearId();
      if (!gearIds.includes(id)) gearIds.push(id);
    }
    return { kind: "gear", gearIds };
  };
  const battle = (rank: BattleRank, early: boolean): Encounter => {
    const seedHere = roll(1_000_000);
    return {
      kind: "battle",
      difficulty: rank !== "normal" ? "hard" : early ? "easy" : "normal",
      seed: seedHere,
      rank,
    };
  };
  const found = (kind: Find): Encounter => {
    if (kind === "ally") return ally();
    if (kind === "gear" && plain.length > 0) return gear();
    return { kind: "training" };
  };

  // Which rows offer finds: between the first and the last, never two
  // in a row.
  const findRows = new Set<number>();
  const open = Array.from({ length: length - 2 }, (_, i) => i + 1);
  while (open.length > 0 && findRows.size < FIND_ROWS) {
    const at = take(open);
    if (!findRows.has(at - 1) && !findRows.has(at + 1)) findRows.add(at);
  }
  // One battle row past the middle is sure to have a tougher fight.
  const later = Array.from({ length }, (_, i) => i).filter(
    (i) => i >= length / 2 && i < length - 1 && !findRows.has(i),
  );
  const eliteRow = later.length > 0 ? pick(later) : -1;

  // A short map has few finds, but always an ally: enemies are made for a
  // party that grows. It is in the first row of finds.
  const allyRow =
    depth <= EARLY_LENGTHS.length ? Math.min(...findRows) : undefined;

  // Every find comes up before any comes up again; that ally is dealt.
  let finds: Find[] =
    allyRow === undefined ? [] : FINDS.filter((f) => f !== "ally");
  const nextFind = (not: Find[]): Find => {
    if (finds.every((f) => not.includes(f))) finds = [...finds, ...FINDS];
    const fresh = finds.filter((f) => !not.includes(f));
    const find = pick(fresh);
    finds.splice(finds.indexOf(find), 1);
    return find;
  };

  const rows = Array.from({ length }, (_, index): Stop[] => {
    const stop = (encounter: Encounter, lane: number): Stop => ({
      encounter,
      lane,
      next: [],
    });
    const middle = Math.floor(LANES / 2);
    if (index === 0) return [stop(battle("normal", true), middle)];
    if (index === length - 1) return [stop(battle("boss", false), middle)];
    const lanes = Array.from({ length: LANES }, (_, lane) => lane);
    if (random() < 0.5) take(lanes);
    const early = index < length / 3;
    if (findRows.has(index)) {
      // Finds on all roads, or a battle on one of them.
      const fight = random() < 0.5 ? pick(lanes) : -1;
      // A different find on every road of the row.
      const here: Find[] = [];
      const allyLane =
        index === allyRow ? pick(lanes.filter((l) => l !== fight)) : -1;
      if (allyLane >= 0) here.push("ally");
      return lanes.map((lane) => {
        if (lane === fight) return stop(battle("normal", early), lane);
        if (lane === allyLane) return stop(found("ally"), lane);
        const find = nextFind(here);
        here.push(find);
        return stop(found(find), lane);
      });
    }
    const elite =
      index === eliteRow || (index >= length / 2 && random() < ELITE_CHANCE)
        ? pick(lanes)
        : -1;
    return lanes.map((lane) =>
      stop(battle(lane === elite ? "elite" : "normal", early), lane),
    );
  });

  // Roads lead to the neighbouring lanes of the next row; every stop has
  // a way on and a way in.
  for (let index = 0; index < length - 1; index++) {
    const here = rows[index]!;
    const there = rows[index + 1]!;
    const nearest = (lane: number, stops: Stop[]) =>
      stops.reduce(
        (best, s, i) =>
          Math.abs(s.lane - lane) < Math.abs(stops[best]!.lane - lane)
            ? i
            : best,
        0,
      );
    for (const from of here) {
      from.next = there.flatMap((to, i) =>
        here.length === 1 ||
        there.length === 1 ||
        Math.abs(to.lane - from.lane) <= 1
          ? [i]
          : [],
      );
      if (from.next.length === 0) from.next = [nearest(from.lane, there)];
    }
    there.forEach((to, i) => {
      if (here.some((from) => from.next.includes(i))) return;
      const from = here[nearest(to.lane, here)]!;
      from.next = [...from.next, i].sort((a, b) => a - b);
    });
  }
  return rows;
}

/** A map with no choices: these encounters one after another. */
export function roadOf(encounters: Encounter[]): Stop[][] {
  return encounters.map((encounter, i) => [
    { encounter, lane: 0, next: i < encounters.length - 1 ? [0] : [] },
  ]);
}

/** The stop the party stands at; null at the roadside or past the end. */
export function currentStop(run: Run): Stop | null {
  const at = run.path[run.position];
  return at === undefined ? null : (run.map[run.position]?.[at] ?? null);
}

/**
 * Where the party can go from the roadside: stops of the row it is at, by
 * index. Empty while it stands at a stop, and when the level is cleared.
 */
export function choices(run: Run): number[] {
  const row = run.map[run.position];
  if (run.defeated || !row || run.path.length > run.position) return [];
  if (run.position === 0) return row.map((_, i) => i);
  const from = run.map[run.position - 1]?.[run.path[run.position - 1]!];
  return (from?.next ?? []).filter((i) => i < row.length);
}

/** The party takes the road to stop `index` of the row it is at. */
export function travel(run: Run, index: number): Run {
  if (!choices(run).includes(index)) return run;
  return { ...run, path: [...run.path.slice(0, run.position), index] };
}

/**
 * Past the stop the party stood at, to the roadside of the next row; with
 * only one way on, straight to that stop. Past the last stop is the town,
 * its shop freshly stocked.
 */
export function moveOn(run: Run): Run {
  const onward: Run = { ...run, position: run.position + 1 };
  if (levelCleared(onward)) return { ...onward, stock: shopStock(onward) };
  const ways = choices(onward);
  return ways.length === 1 ? travel(onward, ways[0]!) : onward;
}

export function currentEncounter(run: Run): Encounter | null {
  return currentStop(run)?.encounter ?? null;
}

/** The level is behind the party: it is in town (town.ts). */
export function levelCleared(run: Run): boolean {
  return !run.defeated && run.position >= run.map.length;
}
