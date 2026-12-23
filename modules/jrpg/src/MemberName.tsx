import { archetypeOf } from "@jforge/rules/core";
import { xpToNext, type Member, type Run } from "../shared";

/** A member's name, class, level and experience. */
export function MemberName({ run, member }: { run: Run; member: Member }) {
  const needed = xpToNext(member.level);
  return (
    <p className="member-name">
      <strong>{member.name}</strong>{" "}
      <span className="muted small">
        {archetypeOf(run.library, member)?.name} · Level {member.level}
        {needed > 0 && ` · ${member.xp} / ${needed} XP`}
      </span>
    </p>
  );
}
