import {
  ARMOUR_KINDS,
  GEAR_CATEGORY_NAMES,
  KIND_NAMES,
  STAT_LABELS,
  blockText,
  type Gear,
  type StatName,
} from "@jforge/rules/core";
import type { BattleSetup } from "@jforge/battle";
import type { Encounter } from "./run";

// Wording for the run screens, kept out of the components so it is tested.

/** A stat's name in a sentence: "attack", but "HP". */
function statWord(stat: StatName): string {
  const label = STAT_LABELS[stat];
  return /^[A-Z]+$/.test(label) ? label : label.toLowerCase();
}

/**
 * What sort of gear it is: a weapon's or off hand's category ("Spear"),
 * armour's class and kind ("Plate head"), else its kind ("Ring").
 */
export function gearKind(gear: Gear): string {
  const kind = KIND_NAMES[gear.slot];
  if (!gear.category) return kind.charAt(0).toUpperCase() + kind.slice(1);
  const category = GEAR_CATEGORY_NAMES[gear.category];
  return (ARMOUR_KINDS as readonly string[]).includes(gear.slot)
    ? `${category} ${kind}`
    : category;
}

/** What a piece of gear does: "+6 attack, x0.9 speed", "Block 50%". */
export function gearSummary(gear: Gear): string {
  const bonuses = gear.bonuses.map((b) =>
    b.op === "add"
      ? `${b.value < 0 ? "−" : "+"}${Math.abs(b.value)} ${statWord(b.stat)}`
      : `×${b.value} ${statWord(b.stat)}`,
  );
  const parts = gear.block ? [blockText(gear.block), ...bonuses] : bonuses;
  return parts.join(", ") || "no bonuses";
}

/** A short name for a stop on the map. */
export function encounterLabel(encounter: Encounter): string {
  switch (encounter.kind) {
    case "ally":
      return "Ally";
    case "gear":
      return "Gear";
    case "training":
      return "Training";
    case "battle":
      return encounter.rank === "boss"
        ? "Final battle"
        : encounter.rank === "elite"
          ? "Elite battle"
          : "Battle";
  }
}

/** Who waits in a battle: "3 × Goblin, Wolf". */
export function enemySummary(setup: BattleSetup): string {
  const counts = new Map<string, number>();
  for (const p of setup.placements) {
    if (p.side !== "enemy") continue;
    counts.set(p.def.name, (counts.get(p.def.name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, n]) => (n > 1 ? `${n} × ${name}` : name))
    .join(", ");
}
