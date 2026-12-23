import { canWear, type Gear, type GearKind } from "@jforge/rules/core";
import { createRandom } from "@jforge/battle";
import type { Run } from "./run";
import { gearOf } from "./battles";
import { drawGear, plainGear } from "./gearDraw";
import { plainId } from "./world";

// The town's gear shops: the blacksmith has what is held, the outfitter
// what is worn.

export type GearShopName = "blacksmith" | "outfitter";
const GEAR_SHOPS: GearShopName[] = ["blacksmith", "outfitter"];
/** Pieces of gear each shop has. */
export const SHOP_GEAR = 4;

const HELD: GearKind[] = ["weapon", "offHand"];
const shopFor = (gear: Gear): GearShopName =>
  HELD.includes(gear.slot) ? "blacksmith" : "outfitter";

/** What `shop` still has for sale. */
export function stockOf(run: Run, shop: GearShopName): Gear[] {
  return run.stock
    .flatMap((id) => gearOf(run, id) ?? [])
    .filter((gear) => shopFor(gear) === shop);
}

/**
 * The gear in the shops of the town after this level: different pieces of
 * the tiers found on it, each of use to someone in the party. The same run
 * always finds the same stock.
 */
export function shopStock(run: Run): string[] {
  const random = createRandom((run.seed + run.depth * 7919) ^ 0x5409);
  const useful = plainGear(run.library).filter((g) =>
    run.party.some((member) => canWear(run.library, member, g)),
  );
  return GEAR_SHOPS.flatMap((shop) => {
    const left = useful.filter((g) => shopFor(g) === shop);
    const stock: string[] = [];
    while (left.length > 0 && stock.length < SHOP_GEAR) {
      const id = drawGear(run.library, left, run.depth, random);
      stock.push(id);
      left.splice(
        left.findIndex((g) => plainId(id) === g.id),
        1,
      );
    }
    return stock;
  });
}
