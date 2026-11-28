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

/** What a piece of gear gives, in one line: "Attack +3, Defence +1". */
export const gearBonuses = (gear: Gear) =>
  gear.bonuses.length > 0 ? gear.bonuses.map(bonusText).join(", ") : "nothing";
