import { levelUp, levelWaiting } from "../shared";
import { MemberName } from "./MemberName";
import { ClassChoice } from "./ClassChoice";
import { SkillTree } from "./SkillTree";
import type { BuildingProps } from "./TownScreen";

/** Where members level up, take on new classes and spend talent points. */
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
            <SkillTree run={run} member={member} onChange={onChange} />
          </div>
        );
      })}
    </section>
  );
}
