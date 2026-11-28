import type { Character, Library } from "@jforge/rules/core";
import type { Position, UnitDef } from "./types";
import { START_LEVEL, XP_PER_ROUND, gainXp } from "./economy";
import { BOARD_COLUMNS, BOARD_ROWS } from "./hex";
import { randomFrom } from "./random";
import { drawFromPool, fullPool, returnToPool, type Pool } from "./shop";
import {
  MAX_STARS,
  copiesIn,
  strengthOf,
  unitDef,
  type OwnedUnit,
} from "./units";

// Every round is a fight against a team of the house's, after TFT: built
// from the same characters the player can buy, drawn the same way from a
// pool of the house's own. A team's encounter strength is its gold cost,
// and the house spends a budget that goes up every round: on more units
// while its level lets it field them, then on stars. Units grow stronger
// only by their stars.

export const ROUNDS = 30;
export const ROUNDS_PER_STAGE = 5;
/** Gold the house spends on the first round's team... */
export const BASE_BUDGET = 2;
/** ...and how much more on each round after. */
export const BUDGET_PER_ROUND = 2.65;
/**
 * Experience the house gains each round, the player's own per round (it
 * buys none): its level is how many units it fields.
 */
export const HOUSE_XP_PER_ROUND = XP_PER_ROUND;

export const stageOf = (round: number) => Math.ceil(round / ROUNDS_PER_STAGE);

/** The gold the house spends on a round's team. */
export const roundBudget = (round: number) =>
  BASE_BUDGET + BUDGET_PER_ROUND * (round - 1);

/** The house's level in a round: how many units its team has at most. */
export const houseLevel = (round: number) =>
  gainXp(START_LEVEL, 0, HOUSE_XP_PER_ROUND * (round - 1)).level;

/** A unit of the house's team, where it stands on the enemy's side. */
export interface Opponent {
  unit: OwnedUnit;
  def: UnitDef;
  position: Position;
}

/** What raising `unit` a star costs: the copies it takes more. */
const starCost = (unit: OwnedUnit, cost: number) =>
  strengthOf(cost, unit.stars + 1) - strengthOf(cost, unit.stars);

/**
 * The house's units for a round: one at a time drawn from its pool, as
 * long as the budget pays for the one drawn and its level has room; then
 * the rest of the budget raises units at random a star, as far as the
 * pool has the copies.
 */
export function teamUnits(
  tiers: Record<string, number>,
  round: number,
  random: () => number,
): OwnedUnit[] {
  const cost = (id: string) => tiers[id] ?? 1;
  const level = houseLevel(round);
  let pool: Pool = fullPool(tiers);
  let left = roundBudget(round);
  const team: OwnedUnit[] = [];
  while (team.length < level) {
    const id = drawFromPool(pool, tiers, level, random);
    if (id === null || cost(id) > left) break;
    team.push({ uid: `h${team.length + 1}`, characterId: id, stars: 1 });
    pool = returnToPool(pool, id, 1, -1);
    left -= cost(id);
  }
  for (;;) {
    const raisable = team.filter(
      (u) =>
        u.stars < MAX_STARS &&
        starCost(u, cost(u.characterId)) <= left &&
        (pool[u.characterId] ?? 0) >= copiesIn(u.stars + 1) - copiesIn(u.stars),
    );
    if (raisable.length === 0) break;
    const unit = raisable[Math.floor(random() * raisable.length)]!;
    left -= starCost(unit, cost(unit.characterId));
    pool = {
      ...pool,
      [unit.characterId]:
        pool[unit.characterId]! -
        (copiesIn(unit.stars + 1) - copiesIn(unit.stars)),
    };
    unit.stars += 1;
  }
  return team;
}

/** A team's encounter strength: the gold cost of its units. */
export const teamStrength = (
  tiers: Record<string, number>,
  units: OwnedUnit[],
) =>
  units.reduce(
    (sum, u) => sum + strengthOf(tiers[u.characterId] ?? 1, u.stars),
    0,
  );

/** The row a unit stands in: its own, or by weapon (ranged behind). */
const rowFor = (def: UnitDef) =>
  Math.min(
    def.preferredRow ?? (def.weapon.kind === "ranged" ? 2 : 0),
    BOARD_ROWS - 1,
  );

/**
 * The house's team for a round, each unit in a free hex of its row (or
 * the nearest row with one). The same seed, the same team.
 */
export function roundTeam(
  library: Library,
  characters: Character[],
  tiers: Record<string, number>,
  round: number,
  seed: number,
): Opponent[] {
  const random = randomFrom(seed);
  const team: Opponent[] = [];
  for (const unit of teamUnits(tiers, round, random)) {
    const def = unitDef(library, characters, unit);
    if (!def) continue;
    const rows = Array.from({ length: BOARD_ROWS }, (_, r) => r).sort(
      (a, b) => Math.abs(a - rowFor(def)) - Math.abs(b - rowFor(def)) || a - b,
    );
    for (const row of rows) {
      const free = Array.from(
        { length: BOARD_COLUMNS },
        (_, col) => col,
      ).filter(
        (col) =>
          !team.some((m) => m.position.col === col && m.position.row === row),
      );
      if (free.length === 0) continue;
      const col = free[Math.floor(random() * free.length)]!;
      team.push({ unit, def, position: { col, row } });
      break;
    }
  }
  return team;
}
