import {
  MAX_SKILLS,
  equippedSkills,
  knownSkills,
  toggleSkill,
  type Member,
  type Run,
} from "../shared";

/** The skills a member knows, to pick those they take into battle. */
export function SkillChoice({
  run,
  member,
  onChange,
}: {
  run: Run;
  member: Member;
  onChange: (run: Run) => void;
}) {
  const known = knownSkills(run.library, member);
  const equipped = equippedSkills(run.library, member).map((s) => s.id);
  const full = equipped.length >= MAX_SKILLS;
  return (
    <div
      role="group"
      aria-label={`${member.name}: skills`}
      className="member-skills"
    >
      <span className="muted small">
        Skills {equipped.length} / {Math.min(MAX_SKILLS, known.length)}
        {full && known.length > MAX_SKILLS && " · leave one out to swap"}
      </span>
      {known.map((skill) => {
        const taken = equipped.includes(skill.id);
        return (
          <button
            key={skill.id}
            type="button"
            className="piece"
            aria-pressed={taken}
            disabled={!taken && full}
            onClick={() => onChange(toggleSkill(run, member.id, skill.id))}
          >
            <strong>{skill.name}</strong>{" "}
            <span className="muted small">
              {skill.mpCost} MP · {skill.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
