import type { StatName } from "./format";
import type { Gear } from "./types";

// Stats and gear in words, for any game's screens.

/** What each stat is called: "HP", "Attack". */
export const STAT_LABELS: Record<StatName, string> = {
  maxHp: "HP",
  maxMp: "MP",
  attack: "Attack",
  magic: "Magic",
  defence: "Defence",
  spirit: "Spirit",
  speed: "Speed",
};

/** One bonus in words: "Attack +3", "Speed ×1.1". */
export const bonusText = (b: Gear["bonuses"][number]) =>
  `${STAT_LABELS[b.stat]} ${b.op === "mul" ? `×${b.value}` : b.value < 0 ? b.value : `+${b.value}`}`;

/** A shield's chance to block, in words: "Block 43%". */
export const blockText = (block: number) => `Block ${Math.round(block * 100)}%`;

/** What a piece of gear gives, in one line: "Block 50%, Defence +2". */
export function gearBonuses(gear: Gear): string {
  const parts = [
    ...(gear.block ? [blockText(gear.block)] : []),
    ...gear.bonuses.map(bonusText),
  ];
  return parts.length > 0 ? parts.join(", ") : "nothing";
}
