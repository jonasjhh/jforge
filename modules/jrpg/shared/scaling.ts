import type { Difficulty } from "@jforge/battle";
import type { BattleRank } from "./run";

// How a run scales with depth, without end: all that enemies, experience,
// gear and gold go by is the map the party is on, never the party itself.
// So a party that is ahead of its map (training, good gear) has it easier.

/** The deepest map up to which the level rises by two a map. */
const QUICK_MAPS = 5;

/**
 * The level of a map: its enemies', and the one a party that fights its way
 * there has. 1, 3, 5, 7, 9, then one more a map: 100 at map 96.
 */
export function mapLevel(depth: number): number {
  return depth <= QUICK_MAPS ? 2 * depth - 1 : depth + QUICK_MAPS - 1;
}

/** What a battle pays, compared to an ordinary one. */
const XP_WEIGHT: Record<Difficulty, number> = {
  easy: 0.6,
  normal: 1,
  hard: 1.5,
};
/** The weights of the battles on a typical road through a map, together. */
const XP_WEIGHT_PER_MAP = 9;

/** Experience a level costs, whether or not there is one to gain. */
export const levelCost = (level: number) => 100 * level;

/**
 * Experience a battle on this map pays a member who is at its level: a
 * map's battles together pay the levels up to the next map's.
 */
export function battleXp(depth: number, difficulty: Difficulty): number {
  let needed = 0;
  for (let l = mapLevel(depth); l < mapLevel(depth + 1); l++) {
    needed += levelCost(l);
  }
  return (needed * XP_WEIGHT[difficulty]) / XP_WEIGHT_PER_MAP;
}

/** Experience lost or won for every level ahead of or behind the map. */
const XP_PER_LEVEL_OFF = 0.1;

/**
 * The share of a battle's experience a member of `level` gains. Ahead of
 * the next map's level they learn less, ten levels ahead nothing; behind
 * this map's they catch up, at most twice as fast.
 */
export function xpShare(level: number, depth: number): number {
  const ahead = Math.max(0, level - mapLevel(depth + 1));
  const behind = Math.max(0, mapLevel(depth) - level);
  return Math.min(2, Math.max(0, 1 + XP_PER_LEVEL_OFF * (behind - ahead)));
}

/** The map from which gear gets better only every few maps. */
const QUICK_TIERS = 4;
const MAPS_PER_TIER = 5;

/**
 * The gear tier of a map (world.ts): one better a map up to Masterwork on
 * the fourth, then one every fifth map.
 */
export function mapTier(depth: number): number {
  return depth <= QUICK_TIERS
    ? depth - 1
    : QUICK_TIERS - 1 + Math.floor((depth - QUICK_TIERS) / MAPS_PER_TIER);
}

/** What prices and gold are multiplied by on a map: they rise together. */
export const priceLevel = (depth: number) => mapTier(depth) + 1;

/** Gold an ordinary battle on the first map pays the party. */
export const BATTLE_GOLD = 30;
/** What a battle's gold is worth: the hard ones pay double. */
const GOLD_WEIGHT: Record<Difficulty, number> = {
  easy: 0.6,
  normal: 1,
  hard: 2,
};

export function battleGold(depth: number, difficulty: Difficulty): number {
  return Math.round(BATTLE_GOLD * GOLD_WEIGHT[difficulty] * priceLevel(depth));
}

/** Levels the enemies of a tougher battle have on the map's. */
export const RANK_LEVELS: Record<BattleRank, number> = {
  normal: 0,
  elite: 2,
  boss: 3,
};

/** The numbers of a skill that threat counts. */
interface YardstickSkill {
  mpCost: number;
  /** Damage, as a share of attack or magic; none for a support skill. */
  power?: number;
}

/**
 * The starting heroes' skills as enemies are measured against them, by id:
 * a fixed copy, so a better or cheaper skill is the party's own advantage
 * and brings no stronger enemies. Change it only to change the enemies.
 */
export const YARDSTICK_SKILLS: Record<string, YardstickSkill> = {
  "power-strike": { mpCost: 4, power: 1.4 },
  brace: { mpCost: 3 },
  "throwing-knife": { mpCost: 3, power: 0.8 },
  focus: { mpCost: 4 },
  "magic-missile": { mpCost: 4, power: 0.9 },
  mend: { mpCost: 6 },
};

/**
 * The enemies' total threat, as a share of that of the party in basic gear
 * at the map's level.
 */
export const BUDGET_SHARE: Record<Difficulty, number> = {
  easy: 0.6,
  normal: 0.97,
  hard: 1.02,
};

/** What every map adds to the enemies' share, without end. */
const HARDER_PER_MAP = 0.012;
/** The second map is eased: recruits have joined, but gear is still scarce. */
const SECOND_MAP = 0.92;
/** What the gear a party gathers over its first maps is worth, at most. */
const GEAR_WORTH = 0.6;

/**
 * What that share is multiplied by on a map: for the gear a party has by
 * then, and to make every map somewhat harder than the last.
 */
export function toughness(depth: number): number {
  if (depth === 2) return SECOND_MAP;
  const geared = (GEAR_WORTH * Math.max(0, depth - 3)) / (depth + 3);
  return 1 + HARDER_PER_MAP * (depth - 1) + geared;
}

/** Enemies in one battle, at most: past that they get stronger instead. */
export const MAX_ENEMIES = 10;
