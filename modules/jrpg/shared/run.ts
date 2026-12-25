import { parseLibrary, type Character, type Library } from "@jforge/rules/core";
import type { Difficulty, Position } from "@jforge/battle";
import { SAVE_VERSION } from "./save";
import { START_LEVEL, runLibrary, startingParty } from "./party";
import { generateLevel, levelCleared } from "./level";
import { START_ITEMS } from "./items";
import { memberDef } from "./loadout";
import { withGearTiers } from "./world";

export {
  START_LEVEL,
  averageLevel,
  heroes,
  runLibrary,
  startingParty,
} from "./party";
export {
  GEAR_CHOICES,
  LANES,
  choices,
  currentEncounter,
  currentStop,
  generateLevel,
  levelCleared,
  roadOf,
  travel,
} from "./level";
export * from "./battles";
export { mapLevel } from "./scaling";
export * from "./finds";
export * from "./items";
export * from "./loadout";
export * from "./paths";
export * from "./town";
export { SHOP_GEAR, stockOf, type GearShopName } from "./shopStock";

// A run: the party travels through levels, each a map of encounters
// generated from a seed (level.ts), with battles (battles.ts) and finds
// (finds.ts) on it. Everything here is pure; the screens only show a run
// and call these functions.

/** An ordinary fight, a tougher one mid-level, or the level's last. */
export type BattleRank = "normal" | "elite" | "boss";

export type Encounter =
  | {
      kind: "battle";
      difficulty: Difficulty;
      /** Seed of the encounter (who the enemies are and where they stand). */
      seed: number;
      rank: BattleRank;
    }
  | { kind: "ally"; character: Character }
  /** Gear lying about: take one piece of these. */
  | { kind: "gear"; gearIds: string[] }
  /** A place to train: one member gains a level's worth of experience. */
  | { kind: "training" };

/** A class a member has been, up to `level` (paths.ts). */
export interface PastClass {
  classId: string;
  level: number;
}

/**
 * A party member: a character designed in char, at a level of the run.
 * Char knows no levels; the run keeps them.
 */
export interface Member extends Character {
  level: number;
  /** Experience not yet spent on levels, which takes a town (town.ts). */
  xp: number;
  /**
   * The ids of the skills they take into battle (loadout.ts); without it,
   * the first they unlocked.
   */
  skills?: string[];
  /**
   * The skill level of each skill they know, by id, in the order unlocked
   * (talents.ts); without it, only their class's first skills.
   */
  talents?: Record<string, number>;
  /** The classes they advanced from, and the level they left each at. */
  past?: PastClass[];
}

/** A place on the level's map. */
export interface Stop {
  encounter: Encounter;
  /** Which of the LANES roads it lies on, for drawing the map. */
  lane: number;
  /** The stops of the next row its road leads to, by their index there. */
  next: number[];
}

export interface Run {
  version: typeof SAVE_VERSION;
  seed: number;
  /** The map the party is on, from 1. Everything scales with it (scaling.ts). */
  depth: number;
  /** What the run is made of, copied at the start so edits don't break it. */
  library: Library;
  party: Member[];
  /** Gear ids nobody wears. */
  bag: string[];
  gold: number;
  /** Consumables the party carries: how many of each, by id (items.ts). */
  items: Record<string, number>;
  /** Gear ids in the shop of the town the party is in. */
  stock: string[];
  /** The level's map: rows of stops, travelled first row to last. */
  map: Stop[][];
  /**
   * The row the party is at; past the last, the level is cleared. It
   * stands at a stop once `path` names one for this row; until then it is
   * at the roadside, choosing where to go.
   */
  position: number;
  /** The stop taken in each row so far, by its index in the row. */
  path: number[];
  defeated: boolean;
  /**
   * The party has acted in the battle it stands at. From then on there is
   * no walking away: the fight is won, lost, or given up (which loses).
   */
  committed?: boolean;
  /** Where the player put party members, by character id (formation.ts). */
  formation?: Record<string, Position>;
}

/** What a won battle paid. */
export interface Reward {
  /** Experience gained, by each member in the party's order. */
  xp: number[];
  gold: number;
}

/** A new run: a hero of each base class sets out, at START_LEVEL. */
export function startRun(source: Library | null, seed: number): Run {
  const party = startingParty(source).map((c) => ({
    ...c,
    level: START_LEVEL,
    xp: 0,
  }));
  const library = withGearTiers(runLibrary(source), 1);
  return {
    version: SAVE_VERSION,
    seed,
    depth: 1,
    library,
    party,
    bag: [],
    gold: 0,
    items: { ...START_ITEMS },
    stock: [],
    map: generateLevel(library, party, seed, 1),
    position: 0,
    path: [0],
    defeated: false,
  };
}
/** Leaves the town after a cleared level for the next, deeper one. */
export function nextLevel(run: Run): Run {
  if (!levelCleared(run)) return run;
  const depth = run.depth + 1;
  const worn = run.party.flatMap((c) => Object.values(c.gear));
  const library = withGearTiers(run.library, depth, [...run.bag, ...worn]);
  return {
    ...run,
    depth,
    library,
    stock: [],
    position: 0,
    path: [0],
    map: generateLevel(library, run.party, run.seed, depth),
  };
}

export const RUN_STORAGE_KEY = "jforge.jrpg.run";

/** Reads a saved run; null unless it is well formed. */
export function parseRun(text: string | null): Run | null {
  if (!text) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const run = data as Partial<Run>;
  const library = parseLibrary(JSON.stringify(run.library ?? null));
  const whole = (n: unknown) => typeof n === "number" && Number.isInteger(n);
  if (
    run.version !== SAVE_VERSION ||
    !library ||
    !whole(run.seed) ||
    !whole(run.depth) ||
    !whole(run.position) ||
    typeof run.defeated !== "boolean" ||
    !Array.isArray(run.party) ||
    run.party.length === 0 ||
    !run.party.every(
      (c) =>
        whole(c.level) &&
        whole(c.xp) &&
        (c.skills === undefined || isIds(c.skills)) &&
        (c.talents === undefined || isTalents(c.talents)) &&
        (c.past === undefined || isPast(c.past)) &&
        memberDef(library, c),
    ) ||
    !whole(run.gold) ||
    typeof run.items !== "object" ||
    run.items === null ||
    !Object.values(run.items).every(whole) ||
    !isIds(run.stock) ||
    !isIds(run.bag) ||
    !Array.isArray(run.path) ||
    !run.path.every(whole) ||
    !Array.isArray(run.map) ||
    !run.map.every((row) => Array.isArray(row) && row.every(isStop))
  ) {
    return null;
  }
  return { ...(run as Run), library };
}

const isIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((id) => typeof id === "string");

const isTalents = (v: unknown): boolean =>
  typeof v === "object" &&
  v !== null &&
  Object.values(v).every((n) => Number.isInteger(n) && n >= 1);

const isPast = (v: unknown): boolean =>
  Array.isArray(v) &&
  v.every(
    (p: Partial<PastClass> | null) =>
      typeof p?.classId === "string" && Number.isInteger(p.level),
  );

function isStop(v: unknown): boolean {
  if (typeof v !== "object" || v === null) return false;
  const stop = v as Record<string, unknown>;
  return (
    isEncounter(stop.encounter) &&
    typeof stop.lane === "number" &&
    Array.isArray(stop.next) &&
    stop.next.every((i) => typeof i === "number")
  );
}

function isEncounter(v: unknown): boolean {
  if (typeof v !== "object" || v === null) return false;
  const e = v as Record<string, unknown>;
  if (e.kind === "battle") {
    return (
      typeof e.seed === "number" &&
      (e.rank === "normal" || e.rank === "elite" || e.rank === "boss") &&
      (e.difficulty === "easy" ||
        e.difficulty === "normal" ||
        e.difficulty === "hard")
    );
  }
  if (e.kind === "gear") {
    return isIds(e.gearIds);
  }
  if (e.kind === "training") return true;
  return e.kind === "ally" && typeof e.character === "object" && !!e.character;
}
