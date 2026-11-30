import type {
  Archetype,
  Character,
  Gear,
  Library,
  Skill,
} from "@jforge/rules/core";
import { archetypeOf } from "@jforge/rules/core";
import { ROW_NAMES } from "./labels";
import { pathColumns } from "./paths";

// How each list of the codex is grouped: a group's name for each item, in
// the order the groups are listed.

/** A list's groups: each item's group, and the groups in order. */
export interface Grouping<T> {
  groupOf: (item: T) => string;
  order: string[];
}

/** Classes by their place in the class graph: base (tier 0), each tier, apart. */
export function classGroups(library: Library): Grouping<Archetype> {
  const { columns, apart } = pathColumns(library);
  const label = (depth: number) =>
    depth === 0 ? "Base classes" : `Tier ${depth}`;
  const byId = new Map<string, string>();
  columns.forEach((column, depth) =>
    column.forEach((a) => byId.set(a.id, label(depth))),
  );
  for (const a of apart) byId.set(a.id, "Not on a path");
  return {
    groupOf: (a) => byId.get(a.id) ?? "Not on a path",
    order: [...columns.map((_, depth) => label(depth)), "Not on a path"],
  };
}

/** Enemy types by the row they prefer. */
export const rowGroups: Grouping<Archetype> = {
  groupOf: (a) => `${ROW_NAMES[a.preferredRow] ?? "Front"} row`,
  order: ROW_NAMES.map((row) => `${row} row`),
};

/** Characters by side: the party's classes, then enemies. */
export function characterGroups(library: Library): Grouping<Character> {
  return {
    groupOf: (c) =>
      archetypeOf(library, c)?.kind === "enemy" ? "Enemies" : "Party",
    order: ["Party", "Enemies"],
  };
}

const TARGET_GROUPS: Record<Skill["target"], string> = {
  enemy: "On enemies",
  ally: "On allies",
  self: "On oneself",
  any: "On anyone",
};

/** Skills by whom they aim at. */
export const skillGroups: Grouping<Skill> = {
  groupOf: (s) => TARGET_GROUPS[s.target],
  order: Object.values(TARGET_GROUPS),
};

const SLOT_GROUPS: Record<Gear["slot"], string> = {
  weapon: "Weapons",
  offHand: "Shields and foci",
  head: "Armour",
  shoulders: "Armour",
  body: "Armour",
  hands: "Armour",
  belt: "Armour",
  legs: "Armour",
  feet: "Armour",
  neck: "Jewellery",
  ring: "Jewellery",
  trinket: "Jewellery",
};

/** Gear by slot. */
export const gearGroups: Grouping<Gear> = {
  groupOf: (g) => SLOT_GROUPS[g.slot],
  order: [...new Set(Object.values(SLOT_GROUPS))],
};
