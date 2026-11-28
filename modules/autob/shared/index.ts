// Autob's public API, importable by other modules as "@jforge/autob/shared".
export * from "./economy";
export * from "./fight";
export {
  TICKS_PER_SECOND,
  FIGHT_TICKS,
  ATTACK_TICKS,
  MOVE_TICKS,
  RANGED_RANGE,
  MANA_PER_ATTACK,
  MANA_PER_HIT,
  MANA_BASE,
  MANA_PER_MP,
  type TimedModifier,
  type Ticking,
  type Fighter,
  type FightEvent,
  type Fight,
  type FightEntry,
  statOf,
  maxHpOf,
  attackTicks,
  rangeOf,
  castable,
  manaCost,
} from "./fighter";
export * from "./gear";
export * from "./hex";
export * from "./opponents";
export * from "./run";
export * from "./shop";
export * from "./units";
export { botRound, botRun } from "./bot";
