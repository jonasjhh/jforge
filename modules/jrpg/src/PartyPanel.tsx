import {
  equippedSkills,
  gearOf,
  levelWaiting,
  type Member,
  type Run,
} from "../shared";
import { MemberName } from "./MemberName";

/** The party on the road: nothing here changes until the next town. */
export function PartyPanel({ run }: { run: Run }) {
  const names = (ids: (string | undefined)[]) =>
    ids.flatMap((id) => gearOf(run, id)?.name ?? []).join(", ");
  const skills = (member: Member) =>
    equippedSkills(run.library, member)
      .map((s) => s.name)
      .join(", ");
  return (
    <section className="panel" aria-label="Party">
      <h2>
        Party <span className="gold">{run.gold} gold</span>
      </h2>
      {run.party.map((member) => {
        const next = levelWaiting(member);
        return (
          <div key={member.id} className="member">
            <MemberName run={run} member={member} />
            {next > member.level && (
              <p className="good small member-line">
                Can reach level {next} in town
              </p>
            )}
            <p className="muted small member-line">
              Skills: {skills(member) || "none"}
            </p>
            <p className="muted small member-line">
              Gear: {names(Object.values(member.gear)) || "none"}
            </p>
          </div>
        );
      })}
      <p className="muted small">Bag: {names(run.bag) || "empty"}</p>
    </section>
  );
}
