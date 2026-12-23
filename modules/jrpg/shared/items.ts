import type { Skill } from "@jforge/rules/core";
import { ITEMS, type ItemDef } from "@jforge/content/jrpg";
import type { Item } from "@jforge/battle";
import type { Run } from "./run";
import { DEFAULT_GROWTH } from "./growth";
import { levelCleared } from "./level";
import { averageLevel } from "./party";
import { priceLevel } from "./scaling";

// Consumables: bought in town, shared by the party and used up in battle.

/** What a party sets out with. */
export const START_ITEMS: Record<string, number> = {
  "item-healing-potion": 2,
};

/** Most of each item the party can carry. */
export const MAX_ITEMS = 3;

export const itemCount = (run: Run, id: string) => run.items[id] ?? 0;

/** What an item costs in the town after this map: as much more as gear. */
export const itemPrice = (item: ItemDef, run: Run) =>
  item.price * priceLevel(run.depth);

/**
 * What an item does for a party of this level: MP and damage grow as the
 * classes' stats do, so that they keep their worth.
 */
export function itemSkill(item: ItemDef, level: number): Skill {
  const grown = 1 + DEFAULT_GROWTH * (level - 1);
  const { skill } = item;
  const { effect } = skill;
  const says = (n: number) => skill.description.replace("{n}", String(n));
  if (effect.type === "restoreMp") {
    const amount = Math.round(effect.amount * grown);
    return {
      ...skill,
      description: says(amount),
      effect: { ...effect, amount },
    };
  }
  if (effect.type === "damage" && effect.flat) {
    const power = Math.round(effect.power * grown);
    return {
      ...skill,
      description: says(power),
      effect: { ...effect, power },
    };
  }
  return skill;
}

/** The items the party brings into battle. */
export function battleItems(run: Run): Item[] {
  const level = averageLevel(run.party);
  return ITEMS.flatMap((item) => {
    const count = itemCount(run, item.skill.id);
    return count > 0 ? [{ skill: itemSkill(item, level), count }] : [];
  });
}

/** The run with only what a battle left of its items. */
export function withItemsLeft(run: Run, left: Item[]): Run {
  const items = { ...run.items };
  for (const { skill, count } of left) items[skill.id] = count;
  return { ...run, items };
}

/** Buys one item in town, as far as gold and room go. */
export function buyItem(run: Run, id: string): Run {
  const item = ITEMS.find((i) => i.skill.id === id);
  if (!levelCleared(run) || !item) return run;
  const price = itemPrice(item, run);
  if (itemCount(run, id) >= MAX_ITEMS || run.gold < price) return run;
  return {
    ...run,
    gold: run.gold - price,
    items: { ...run.items, [id]: itemCount(run, id) + 1 },
  };
}
