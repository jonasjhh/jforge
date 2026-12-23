import { ITEMS } from "@jforge/content/jrpg";
import {
  MAX_ITEMS,
  averageLevel,
  buyItem,
  itemCount,
  itemPrice,
  itemSkill,
} from "../shared";
import type { BuildingProps } from "./TownScreen";

/** Sells the consumables the party uses up in battle. */
export function Apothecary({ run, onChange }: BuildingProps) {
  return (
    <section className="panel" aria-label="For sale">
      <h2>For sale</h2>
      <p className="muted small">
        Shared by the party. Using one in battle takes the member's turn.
      </p>
      <ul className="wares">
        {ITEMS.map((item) => {
          const { id, name } = item.skill;
          const price = itemPrice(item, run);
          const count = itemCount(run, id);
          return (
            <li key={id}>
              <span>
                <strong>{name}</strong>{" "}
                <span className="muted small">
                  {count} / {MAX_ITEMS} ·{" "}
                  {itemSkill(item, averageLevel(run.party)).description}
                </span>
              </span>
              <button
                type="button"
                className="secondary"
                aria-label={`Buy ${name} for ${price} gold`}
                disabled={run.gold < price || count >= MAX_ITEMS}
                onClick={() => onChange(buyItem(run, id))}
              >
                {count >= MAX_ITEMS ? "Full" : `Buy ${price}`}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
