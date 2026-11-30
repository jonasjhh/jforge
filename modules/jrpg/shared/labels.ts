import { GEAR_CATEGORY_NAMES, blockText, type Gear } from "@jforge/rules/core";
import type { BattleSetup } from "@jforge/battle";
import type { Encounter } from "./run";

// Wording for the run screens, kept out of the components so it is tested.

const STAT_WORDS = {
  maxHp: "HP",
  maxMp: "MP",
  attack: "attack",
  magic: "magic",
  defence: "defence",
  spirit: "spirit",
  speed: "speed",
} as const;

const SLOT_WORDS = {
  weapon: "Weapon",
  offHand: "Off hand",
  armour: "Armour",
  accessory: "Accessory",
} as const;

/** What sort of gear it is: its category ("Spear"), else its slot. */
export function gearKind(gear: Gear): string {
  return gear.category
    ? GEAR_CATEGORY_NAMES[gear.category]
    : SLOT_WORDS[gear.slot];
}

/** What a piece of gear does: "+6 attack, x0.9 speed", "Block 50%". */
export function gearSummary(gear: Gear): string {
  const bonuses = gear.bonuses.map((b) =>
    b.op === "add"
      ? `${b.value < 0 ? "−" : "+"}${Math.abs(b.value)} ${STAT_WORDS[b.stat]}`
      : `×${b.value} ${STAT_WORDS[b.stat]}`,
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
