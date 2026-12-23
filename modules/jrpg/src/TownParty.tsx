import {
  GEAR_CATEGORY_NAMES,
  GEAR_SLOTS,
  SLOT_NAMES,
  archetypeOf,
  canWear,
  fitsSlot,
  type Character,
  type GearSlot,
} from "@jforge/rules/core";
import {
  changeGear,
  gearOf,
  gearSummary,
  levelUp,
  levelWaiting,
  type Run,
} from "../shared";
import { MemberName } from "./MemberName";
import { SkillChoice } from "./SkillChoice";

interface TownPartyProps {
  run: Run;
  onChange: (run: Run) => void;
}

/** The party in town: levels to gain, skills to choose, gear to change. */
export function TownParty({ run, onChange }: TownPartyProps) {
  // What in the bag fits the slot and the member's class.
  const inBag = (member: Character, slot: GearSlot) =>
    [...new Set(run.bag)].flatMap((id) => {
      const gear = gearOf(run, id);
      const type = archetypeOf(run.library, member);
      return gear &&
        fitsSlot(type, gear, slot) &&
        canWear(run.library, member, gear)
        ? [gear]
        : [];
    });
  return (
    <section className="panel" aria-label="Party">
      <h2>Party</h2>
      {run.party.map((member) => {
        const type = archetypeOf(run.library, member);
        const next = levelWaiting(member);
        return (
          <div key={member.id} className="member">
            <MemberName run={run} member={member} />
            {next > member.level && (
              <button
                type="button"
                className="primary"
                onClick={() => onChange(levelUp(run, member.id))}
              >
                Level {member.name} up to {next}
              </button>
            )}
            <SkillChoice run={run} member={member} onChange={onChange} />
            <details className="member-fold">
              <summary>
                Gear{" "}
                <span className="muted small">
                  {GEAR_SLOTS.filter((s) => gearOf(run, member.gear[s])).length}{" "}
                  / {GEAR_SLOTS.length} worn
                </span>
              </summary>
              {type?.proficiencies && (
                <p className="muted small member-uses">
                  Uses:{" "}
                  {type.proficiencies
                    .map((c) => GEAR_CATEGORY_NAMES[c])
                    .join(", ")}
                </p>
              )}
              <div className="member-gear">
                {GEAR_SLOTS.map((slot) => {
                  const worn = gearOf(run, member.gear[slot]);
                  return (
                    <label key={slot} className="gear-slot">
                      <span className="muted small">{SLOT_NAMES[slot]}</span>
                      <select
                        aria-label={`${member.name}: ${SLOT_NAMES[slot]}`}
                        value={worn?.id ?? ""}
                        onChange={(e) =>
                          onChange(
                            changeGear(
                              run,
                              member.id,
                              slot,
                              e.target.value || null,
                            ),
                          )
                        }
                      >
                        <option value="">None</option>
                        {worn && <option value={worn.id}>{worn.name}</option>}
                        {inBag(member, slot)
                          .filter((g) => g.id !== worn?.id)
                          .map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name} ({gearSummary(g)})
                            </option>
                          ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </details>
          </div>
        );
      })}
    </section>
  );
}
