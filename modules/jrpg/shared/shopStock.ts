import { canWear } from "@jforge/rules/core";
import { createRandom } from "@jforge/battle";
import type { Run } from "./run";
import { drawGear, plainGear } from "./gearDraw";

/** Pieces of gear a town's shop has. */
export const SHOP_GEAR = 8;

/**
 * The gear in the shop of the town after this level: different pieces of
 * the tiers found on it, each of use to someone in the party. The same run
 * always finds the same stock.
 */
export function shopStock(run: Run): string[] {
  const random = createRandom((run.seed + run.depth * 7919) ^ 0x5409);
  const left = plainGear(run.library).filter((g) =>
    run.party.some((member) => canWear(run.library, member, g)),
  );
  const stock: string[] = [];
  while (left.length > 0 && stock.length < SHOP_GEAR) {
    const id = drawGear(run.library, left, run.depth, random);
    stock.push(id);
    left.splice(
      left.findIndex((g) => id.replace(/\+\d$/, "") === g.id),
      1,
    );
  }
  return stock;
}
