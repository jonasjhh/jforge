import { castSkill } from "./skills";
import { validateSkill } from "./skillAim";
import type { BattleEvent, BattleState, Cell, Item, Unit } from "./types";

// Items: consumables the party carries into battle and shares. Each works
// as the skill it holds, for whoever uses it, and is spent by it.

/** Whether `unit` can use items at all: the party's own, not a summon. */
export function canUseItems(unit: Unit): boolean {
  return unit.side === "player" && !unit.summonedBy;
}

/** The items left to use, for `unit`. */
export function itemsFor(state: BattleState, unit: Unit): Item[] {
  return canUseItems(unit) ? state.items.filter((i) => i.count > 0) : [];
}

/** Why `unit` can't use this item on `cell` right now, or null if it can. */
export function validateItem(
  state: BattleState,
  unit: Unit,
  itemId: string,
  cell: Cell,
): string | null {
  const item = itemsFor(state, unit).find((i) => i.skill.id === itemId);
  return item ? validateSkill(state, unit, item.skill, cell) : "No such item";
}

/** Uses an item that has already been validated, and spends it. */
export function spendItem(
  state: BattleState,
  unit: Unit,
  itemId: string,
  cell: Cell,
  events: BattleEvent[],
): void {
  const item = state.items.find((i) => i.skill.id === itemId);
  if (!item) throw new Error(`Unknown item ${itemId}`);
  item.count -= 1;
  castSkill(state, unit, item.skill, cell, events);
}
