import { canWear, type Gear } from "@jforge/rules/core";
import {
  buyGear,
  gearKind,
  gearOf,
  gearPrice,
  gearSummary,
  sellGear,
  sellPrice,
  type Run,
} from "../shared";

/** The town's shop: gear to buy with the party's gold, and the bag to sell. */
export function ShopPanel({
  run,
  onChange,
}: {
  run: Run;
  onChange: (run: Run) => void;
}) {
  const pieces = (ids: string[]) => ids.flatMap((id) => gearOf(run, id) ?? []);
  const users = (gear: Gear) =>
    run.party
      .filter((member) => canWear(run.library, member, gear))
      .map((member) => member.name)
      .join(", ");
  const stock = pieces(run.stock);
  const bag = pieces(run.bag);
  return (
    <section className="panel" aria-label="Shop">
      <h2>
        Shop <span className="gold">{run.gold} gold</span>
      </h2>
      <h3>Gear</h3>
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
      <h3>Sell from the bag</h3>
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
  );
}
