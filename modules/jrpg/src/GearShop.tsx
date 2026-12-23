import { canWear, type Gear } from "@jforge/rules/core";
import {
  buyGear,
  gearKind,
  gearOf,
  gearPrice,
  gearSummary,
  sellGear,
  sellPrice,
  stockOf,
  type GearShopName,
} from "../shared";
import type { BuildingProps } from "./TownScreen";

export const Blacksmith = (props: BuildingProps) => (
  <GearShop {...props} shop="blacksmith" />
);
export const Outfitter = (props: BuildingProps) => (
  <GearShop {...props} shop="outfitter" />
);

/** A shop with its own kinds of gear, which buys any piece from the bag. */
function GearShop({
  run,
  onChange,
  shop,
}: BuildingProps & { shop: GearShopName }) {
  const users = (gear: Gear) =>
    run.party
      .filter((member) => canWear(run.library, member, gear))
      .map((member) => member.name)
      .join(", ");
  const stock = stockOf(run, shop);
  const bag = run.bag.flatMap((id) => gearOf(run, id) ?? []);
  return (
    <>
      <section className="panel" aria-label="For sale">
        <h2>For sale</h2>
        {stock.length === 0 && <p className="muted small">Sold out.</p>}
        <ul className="wares">
          {stock.map((gear) => (
            <li key={gear.id}>
              <span>
                <strong>{gear.name}</strong>{" "}
                <span className="muted small">
                  {gearKind(gear)} · {gearSummary(gear)} · for {users(gear)}
                </span>
              </span>
              <button
                type="button"
                className="secondary"
                aria-label={`Buy ${gear.name} for ${gearPrice(gear)} gold`}
                disabled={run.gold < gearPrice(gear)}
                onClick={() => onChange(buyGear(run, gear.id))}
              >
                Buy {gearPrice(gear)}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel" aria-label="Your bag">
        <h2>Sell from the bag</h2>
        {bag.length === 0 && <p className="muted small">The bag is empty.</p>}
        <ul className="wares">
          {bag.map((gear, i) => (
            <li key={`${gear.id}-${i}`}>
              <span>
                <strong>{gear.name}</strong>{" "}
                <span className="muted small">
                  {gearKind(gear)} · {gearSummary(gear)}
                </span>
              </span>
              <button
                type="button"
                className="secondary"
                aria-label={`Sell ${gear.name} for ${sellPrice(gear)} gold`}
                onClick={() => onChange(sellGear(run, gear.id))}
              >
                Sell {sellPrice(gear)}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
