import type { Gear } from "@jforge/rules/core";
import {
  createRandom,
  estimateThreat,
  isBackLiner,
  randomEncounter,
  type BattleSetup,
  type CombatantDef,
  type Difficulty,
  type Item,
  type Placement,
} from "@jforge/battle";
import type { BattleRank, Reward, Run } from "./run";
import { levelledDef } from "./growth";
import { battleItems, withItemsLeft } from "./items";
import { memberDef } from "./loadout";
import { formationOf } from "./formation";
import { START_LEVEL, averageLevel, isClass } from "./party";
import { currentEncounter, moveOn } from "./level";

// The battles of a run: who the party meets, how strong, and what
// winning or losing does.

/** Kinds of enemy in one battle, at most. */
export const MAX_PACK_KINDS = 3;
/** Levels the enemies of a tougher battle have on ordinary ones. */
const RANK_LEVELS: Record<BattleRank, number> = {
  normal: 0,
  elite: 2,
  boss: 3,
};
/** Experience per point of enemy threat, shared out over the party. */
const XP_PER_THREAT = 40;
/** Gold per point of enemy threat, for the whole party. */
export const GOLD_PER_THREAT = 2.4;
/** What a battle's gold is worth by rank: the hard ones pay double. */
export const RANK_GOLD: Record<BattleRank, number> = {
  normal: 1,
  elite: 2,
  boss: 2,
};
/** Levels every enemy gains per level of the run after the first. */
const ENEMY_LEVELS_PER_DEPTH = 1;
/**
 * The enemies' total threat as a share of the party's own estimated
 * threat, so encounters keep pace with levels, gear and party size.
 */
export const BUDGET_SHARE: Record<Difficulty, number> = {
  easy: 0.52,
  normal: 0.86,
  hard: 0.98,
};

/** Every level deeper, the enemies' share grows by this much of itself. */
export const DEPTH_GROWTH = 0.02;

export function gearOf(run: Run, id: string | undefined): Gear | undefined {
  return run.library.gear.find((g) => g.id === id);
}

/** The party as melee fights with it. */
function partyDefs(run: Run): CombatantDef[] {
  return run.party.flatMap((c) => memberDef(run.library, c) ?? []);
}

/** Levels the enemies have gained: the party's own, plus the depth's. */
export function enemyLevelBonus(run: Run): number {
  const gained = Math.max(0, averageLevel(run.party) - START_LEVEL);
  return gained + ENEMY_LEVELS_PER_DEPTH * (run.depth - 1);
}

/**
 * Who the party can meet: the library's enemies, from START_LEVEL up as
 * the party and the run's depth grow.
 */
export function monsterPool(run: Run, tougher = 0): CombatantDef[] {
  const level = START_LEVEL + enemyLevelBonus(run) + tougher;
  return run.library.characters
    .filter((c) => !isClass(run.library, c))
    .flatMap((c) => levelledDef(run.library, c, level) ?? []);
}

/**
 * The enemies' threat budget for a battle of this difficulty: a share of
 * the party's threat that grows with the run's depth.
 */
export function threatBudget(run: Run, difficulty: Difficulty): number {
  const party = partyDefs(run).reduce((sum, d) => sum + estimateThreat(d), 0);
  const deeper = 1 + DEPTH_GROWTH * (run.depth - 1);
  return party * BUDGET_SHARE[difficulty] * deeper;
}

/**
 * The kinds of enemy in the battle with this seed: up to MAX_PACK_KINDS
 * of the pool, so one battle is wolves and vipers, the next a golem. The
 * first is a front-liner when the pool has one, so back-liners always have
 * a line to stand behind.
 */
export function packFor(pool: CombatantDef[], seed: number): CombatantDef[] {
  const random = createRandom(seed ^ 0x5eed);
  const left = [...pool];
  const kinds = 1 + Math.floor(random() * MAX_PACK_KINDS);
  const pack: CombatantDef[] = [];
  const take = (from: CombatantDef[]) => {
    const def = from[Math.floor(random() * from.length)]!;
    left.splice(left.indexOf(def), 1);
    pack.push(def);
  };
  const front = left.filter((def) => !isBackLiner(def));
  if (front.length > 0) take(front);
  while (left.length > 0 && pack.length < kinds) take(left);
  return pack;
}

/** The battle at the party's position; null when it isn't one. */
export function battleFor(run: Run): BattleSetup | null {
  const encounter = currentEncounter(run);
  if (run.defeated || encounter?.kind !== "battle") return null;
  const pool = monsterPool(run, RANK_LEVELS[encounter.rank]);
  const drawn = randomEncounter(
    encounter.seed,
    encounter.difficulty,
    { party: [], monsters: packFor(pool, encounter.seed) },
    threatBudget(run, encounter.difficulty),
  );
  // The enemies stand where the seed puts them, the party in formation.
  const cells = formationOf(run);
  const party = run.party.flatMap((member): Placement[] => {
    const def = memberDef(run.library, member);
    return def ? [{ def, side: "player", position: cells[member.id]! }] : [];
  });
  // A boss battle's enemies are bosses: Execute can't finish them.
  const enemies =
    encounter.rank === "boss"
      ? drawn.placements.map((p) => ({ ...p, def: { ...p.def, boss: true } }))
      : drawn.placements;
  return { placements: [...party, ...enemies], items: battleItems(run) };
}

/**
 * The seed the battle at the party's position is fought with. Fixed per
 * encounter, so coming back to a fight never rerolls its luck.
 */
export function battleSeed(run: Run): number {
  const encounter = currentEncounter(run);
  return encounter?.kind === "battle" ? encounter.seed ^ 0xba77 : 0;
}

/** The party gives its first command in the battle it stands at. */
export function commitBattle(run: Run): Run {
  return battleFor(run) && !run.committed ? { ...run, committed: true } : run;
}

/**
 * Leaving a battle: free before the party has acted, the end of the run
 * after.
 */
export function leaveBattle(run: Run): Run {
  return run.committed ? loseBattle(run) : run;
}

function enemyThreat(setup: BattleSetup): number {
  return setup.placements
    .filter((p) => p.side === "enemy")
    .reduce((sum, p) => sum + (p.def.threat ?? 1), 0);
}

/** Experience each member gets for beating the enemies of `setup`. */
export function xpFor(setup: BattleSetup, partySize: number): number {
  return Math.round(
    (XP_PER_THREAT * enemyThreat(setup)) / Math.max(1, partySize),
  );
}

/** Gold the party loots from the beaten enemies of `setup`. */
export function goldFor(setup: BattleSetup, rank: BattleRank): number {
  return Math.round(GOLD_PER_THREAT * RANK_GOLD[rank] * enemyThreat(setup));
}

/**
 * The battle is won: everyone gains experience (levels wait for town), the
 * party loots the gold (no gear or items). `left` is what remains of the
 * items brought; without it, none were used.
 */
export function winBattle(
  run: Run,
  left: Item[] = [],
): { run: Run; reward: Reward } | null {
  const encounter = currentEncounter(run);
  const setup = battleFor(run);
  if (encounter?.kind !== "battle" || !setup) return null;
  const xp = xpFor(setup, run.party.length);
  const gold = goldFor(setup, encounter.rank);
  return {
    run: moveOn({
      ...withItemsLeft(run, left),
      party: run.party.map((c) => ({ ...c, xp: c.xp + xp })),
      gold: run.gold + gold,
      committed: false,
    }),
    reward: { xp, gold },
  };
}

/** The battle is lost (or drawn): the run ends here. */
export function loseBattle(run: Run): Run {
  return { ...run, defeated: true, committed: false };
}
