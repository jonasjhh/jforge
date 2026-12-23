import type { Skill } from "@jforge/rules/core";

/** A consumable: bought in town, used up in battle. */
export interface ItemDef {
  /**
   * What using it does; its id is the item's. "{n}" in its description is
   * its MP or damage at the party's level.
   */
  skill: Skill;
  /** What it costs in the first town. */
  price: number;
}

const item = (
  price: number,
  skill: Omit<Skill, "mpCost" | "category" | "area"> & Partial<Skill>,
): ItemDef => ({
  price,
  skill: { mpCost: 0, category: "skill", area: "single", ...skill },
});

/**
 * jrpg's consumables. Shares of max HP suit every level; the Ether's MP and
 * the Fire Flask's damage are what they do at level 1.
 */
export const ITEMS: ItemDef[] = [
  item(25, {
    id: "item-healing-potion",
    name: "Healing Potion",
    description: "Heals an ally by 40% of their max HP.",
    target: "ally",
    effect: { type: "heal", power: 0.4, of: "maxHp" },
  }),
  item(35, {
    id: "item-ether",
    name: "Ether",
    description: "Drink it to regain {n} MP.",
    target: "self",
    effect: { type: "restoreMp", amount: 20 },
  }),
  item(60, {
    id: "item-phoenix-feather",
    name: "Phoenix Feather",
    description: "Brings a fallen ally back with 40% of their max HP.",
    target: "ally",
    effect: { type: "revive", power: 0.4, of: "maxHp" },
  }),
  item(30, {
    id: "item-fire-flask",
    name: "Fire Flask",
    description: "Deals {n} fire damage on the aimed cell and those beside it.",
    target: "any",
    area: "near",
    effect: {
      type: "damage",
      kind: "magical",
      element: "fire",
      power: 26,
      flat: true,
    },
  }),
  item(15, {
    id: "item-antidote",
    name: "Antidote",
    description: "Rids an ally of every harmful status and weakness.",
    target: "ally",
    effect: { type: "cleanse" },
  }),
];
