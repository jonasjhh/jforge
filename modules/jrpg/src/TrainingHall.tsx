import { levelUp, levelWaiting } from "../shared";
import { MemberName } from "./MemberName";
import { ClassChoice } from "./ClassChoice";
import { SkillChoice } from "./SkillChoice";
import type { BuildingProps } from "./TownScreen";

/** Where members spend their experience advance to new classes and choose their skills. */
export function TrainingHall({ run, onChange }: BuildingProps) {
  return (
    <section className="panel" aria-label="Party">
      <h2>Party</h2>
      {run.party.map((member) => {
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
            <ClassChoice run={run} member={member} onChange={onChange} />
            <SkillChoice run={run} member={member} onChange={onChange} />
          </div>
        );
      })}
    </section>
  );
}
