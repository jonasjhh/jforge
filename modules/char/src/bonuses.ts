import type { Gear } from "@jforge/rules/core";
import { STAT_LABELS } from "./labels";

/** One bonus in words: "Attack +3", "Speed ×1.1". */
export const bonus = (b: Gear["bonuses"][number]) =>
  `${STAT_LABELS[b.stat]} ${b.op === "mul" ? `×${b.value}` : b.value < 0 ? b.value : `+${b.value}`}`;

/** What a piece of gear gives, in one line: "Attack +3, Defence +1". */
export const gearBonuses = (gear: Gear) =>
  gear.bonuses.length > 0 ? gear.bonuses.map(bonus).join(", ") : "nothing";
