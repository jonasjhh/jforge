import { useState } from "react";
import {
  advance,
  advancesFor,
  TALENT_TREES,
  treeSkills,
  type Member,
  type Run,
} from "../shared";

const withArticle = (name: string) =>
  `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;

/** The classes a member can advance to, if any; the choice is for good. */
export function ClassChoice({
  run,
  member,
  onChange,
}: {
  run: Run;
  member: Member;
  onChange: (run: Run) => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const types = advancesFor(run.library, member);
  const type = types.find((t) => t.id === chosen);
  if (types.length === 0) return null;
  const skillNames = (classId: string) => {
    const tree = TALENT_TREES[classId];
    return (tree ? treeSkills(tree) : [])
      .flatMap((id) => run.library.skills.find((s) => s.id === id)?.name ?? [])
      .join(", ");
  };
  return (
    <div
      role="group"
      aria-label={`${member.name}: new class`}
      className="member-skills"
    >
      <span className="muted small">
        {member.name} can take on a new class. Its skills replace the old ones,
        every talent point comes back to spend on them, and there is no way
        back.
      </span>
      {types.map((t) => (
        <button
          key={t.id}
          type="button"
          className="piece"
          aria-pressed={t === type}
          onClick={() => setChosen(t.id)}
        >
          <strong>{t.name}</strong>{" "}
          <span className="muted small">{skillNames(t.id)}</span>
        </button>
      ))}
      {type && (
        <button
          type="button"
          className="primary"
          onClick={() => onChange(advance(run, member.id, type.id))}
        >
          Make {member.name} {withArticle(type.name)}
        </button>
      )}
    </div>
  );
}
