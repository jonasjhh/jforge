import { gearBonuses, type GearSlot } from "@jforge/rules/core";
import {
  canWearOn,
  gearOf,
  takeOff,
  wear,
  type OwnedUnit,
  type Run,
} from "../shared";

const SLOTS: GearSlot[] = ["weapon", "offHand", "armour", "accessory"];

const SLOT_WORDS: Record<GearSlot, string> = {
  weapon: "weapon",
  offHand: "off hand",
  armour: "armour",
  accessory: "accessory",
};

interface StashProps {
  run: Run;
  /** The unit tapped, if any: it wears what is tapped here. */
  unit: OwnedUnit | undefined;
  onChange: (run: Run) => void;
}

/**
 * The gear nobody wears, and the held unit's own. With a unit held, tap
 * a piece its class can use to put it on, or one it wears to take it off.
 */
export function Stash({ run, unit, onChange }: StashProps) {
  const change = (next: Run | null) => next && onChange(next);
  return (
    <section className="panel" aria-label="Stash">
      <h2>Stash</h2>
      {unit && (
        <div className="gear-list" aria-label="Worn">
          {SLOTS.map((slot) => {
            const gear = gearOf(run, unit.gear?.[slot]);
            return (
              <button
                key={slot}
                type="button"
                className="gear"
                disabled={!gear}
                aria-label={
                  gear ? `Take off ${gear.name}` : `No ${SLOT_WORDS[slot]}`
                }
                onClick={() => change(takeOff(run, unit.uid, slot))}
              >
                <strong>{gear?.name ?? `No ${SLOT_WORDS[slot]}`}</strong>
                {gear && <span className="small">{gearBonuses(gear)}</span>}
              </button>
            );
          })}
        </div>
      )}
      {run.stash.length === 0 ? (
        <p className="muted small">
          A piece of gear drops here after every round.
        </p>
      ) : (
        <div className="gear-list">
          {run.stash.map((id, i) => {
            const gear = gearOf(run, id);
            if (!gear) return null;
            const fits = !!unit && canWearOn(run, unit, gear);
            return (
              <button
                key={`${id}-${i}`}
                type="button"
                className="gear"
                disabled={!fits}
                onClick={() => unit && change(wear(run, unit.uid, id))}
              >
                <strong>{gear.name}</strong>
                <span className="small">{gearBonuses(gear)}</span>
              </button>
            );
          })}
        </div>
      )}
      {!unit && run.stash.length > 0 && (
        <p className="muted small">Tap a unit to give it gear.</p>
      )}
    </section>
  );
}
