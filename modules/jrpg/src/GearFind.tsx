import { useState } from "react";
import { canWear } from "@jforge/rules/core";
import {
  gearOf,
  gearKind,
  gearSummary,
  resolveGear,
  type Run,
} from "../shared";

/** Gear lying about: pick one piece for the bag. */
export function GearFind({
  run,
  gearIds,
  step,
  onChange,
}: {
  run: Run;
  gearIds: string[];
  step: string;
  onChange: (run: Run) => void;
}) {
  const pieces = gearIds.flatMap((id) => gearOf(run, id) ?? []);
  const [chosen, setChosen] = useState(pieces[0]?.id ?? null);
  const chosenPiece = pieces.find((piece) => piece.id === chosen);
  const users = chosenPiece
    ? run.party.filter((member) => canWear(run.library, member, chosenPiece))
    : [];
  return (
    <section className="panel" aria-label="Encounter">
      <h2>
        Something in the grass <span className="muted small">{step}</span>
      </h2>
      {pieces.length > 0 ? (
        <>
          <p className="muted small">Take one.</p>
          <div className="pieces" role="radiogroup" aria-label="Gear">
            {pieces.map((piece) => (
              <button
                key={piece.id}
                type="button"
                role="radio"
                aria-checked={piece.id === chosen}
                className="piece"
                onClick={() => setChosen(piece.id)}
              >
                <strong>{piece.name}</strong>{" "}
                <span className="muted small">
                  {gearKind(piece)} · {gearSummary(piece)}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>Nothing of use.</p>
      )}
      {chosenPiece && (
        <p className="muted small">
          {users.length > 0
            ? `${users.map((m) => m.name).join(", ")} can use it, once you reach town.`
            : "Nobody in the party can use it, but a shop will buy it."}
        </p>
      )}
      <button
        type="button"
        className="primary"
        onClick={() => onChange(resolveGear(run, chosen))}
      >
        {chosen !== null ? "Take it" : "Move on"}
      </button>
    </section>
  );
}
