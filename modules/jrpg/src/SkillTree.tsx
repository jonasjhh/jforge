import { useState } from "react";
import {
  FINAL_BRANCHES,
  MAX_SKILLS,
  OPENING_LEVEL,
  TALENT_TREES,
  canSpendOn,
  equippedSkills,
  improvedSkill,
  lockedBy,
  maxSkillLevel,
  pointsLeft,
  skillLevels,
  spendPoint,
  toggleSkill,
  type Member,
  type Run,
} from "../shared";

interface SkillTreeProps {
  run: Run;
  member: Member;
  onChange: (run: Run) => void;
}

/** A member's talent tree: points to spend, and the skills to fight with. */
export function SkillTree({ run, member, onChange }: SkillTreeProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const tree = TALENT_TREES[member.archetypeId];
  const levels = skillLevels(member);
  if (!tree || !levels) return null;
  const points = pointsLeft(member);
  const equipped = equippedSkills(run.library, member);
  const node = (id: string) => {
    const skill = run.library.skills.find((s) => s.id === id);
    if (!skill) return null;
    const level = levels[id];
    const locked = !level && lockedBy(tree, levels, id) !== null;
    const taken = equipped.some((s) => s.id === id);
    const state = level
      ? `Level ${level}${taken ? " · in battle" : ""}`
      : locked
        ? "Locked"
        : "Can be unlocked";
    return (
      <button
        key={id}
        type="button"
        className={`tree-node${level ? " known" : ""}${locked ? " locked" : ""}`}
        aria-pressed={id === chosen}
        onClick={() => setChosen(id === chosen ? null : id)}
      >
        <strong>{skill.name}</strong> <span className="small">{state}</span>
      </button>
    );
  };
  return (
    <div role="group" aria-label={`${member.name}: skills`} className="tree">
      <span className={points > 0 ? "good small" : "muted small"}>
        {points} talent point{points === 1 ? "" : "s"} to spend
      </span>
      <span className="muted small">
        In battle {equipped.length} / {MAX_SKILLS}:{" "}
        {equipped.map((s) => s.name).join(", ") || "none"}
      </span>
      <div className="tree-branches">
        {tree.branches.map((branch) => (
          <div key={branch.name} className="tree-branch">
            <span className="muted small">{branch.name}</span>
            {branch.skills.map(node)}
          </div>
        ))}
      </div>
      {tree.final && node(tree.final)}
      {chosen ? (
        <SkillDetail
          run={run}
          member={member}
          onChange={onChange}
          skillId={chosen}
        />
      ) : (
        <span className="muted small">
          Tap a skill to read, improve or choose it.
        </span>
      )}
    </div>
  );
}

/** One skill of the tree: what it does, what a point adds, and the buttons. */
function SkillDetail({
  run,
  member,
  onChange,
  skillId,
}: SkillTreeProps & { skillId: string }) {
  const tree = TALENT_TREES[member.archetypeId];
  const levels = skillLevels(member);
  const skill = run.library.skills.find((s) => s.id === skillId);
  if (!tree || !levels || !skill) return null;
  const level = levels[skillId] ?? 0;
  const max = maxSkillLevel(skill);
  const now = improvedSkill(skill, level);
  const next = improvedSkill(skill, level + 1);
  const nameOf = (id: string) =>
    run.library.skills.find((s) => s.id === id)?.name ?? id;
  const lock = level > 0 ? null : lockedBy(tree, levels, skillId);
  const equipped = equippedSkills(run.library, member);
  const taken = equipped.some((s) => s.id === skillId);
  return (
    <div className="tree-detail" role="region" aria-label={skill.name}>
      <p>
        <strong>{skill.name}</strong>{" "}
        <span className="muted small">{now.mpCost} MP</span>
      </p>
      <p className="small">{skill.description}</p>
      {level > 1 && <p className="small">Now: {now.description}</p>}
      {level > 0 && level < max && (
        <p className="small good">
          Next: {next.description} {next.mpCost} MP.
        </p>
      )}
      {level >= max && (
        <p className="muted small">As good as it gets: skill level {max}.</p>
      )}
      {lock && (
        <p className="muted small">
          {lock.kind === "final"
            ? `Opens once ${FINAL_BRANCHES} branches are unlocked to the end.`
            : `Opens once ${lock.skillIds.map(nameOf).join(" or ")} is at level ${OPENING_LEVEL}.`}
        </p>
      )}
      {level < max && !lock && (
        <button
          type="button"
          className="primary"
          disabled={!canSpendOn(run.library, member, skillId)}
          onClick={() => onChange(spendPoint(run, member.id, skillId))}
        >
          {level === 0 ? "Unlock" : "Improve"} {skill.name} (1 point)
        </button>
      )}
      {level > 0 && (
        <button
          type="button"
          className="piece"
          disabled={!taken && equipped.length >= MAX_SKILLS}
          onClick={() => onChange(toggleSkill(run, member.id, skillId))}
        >
          {taken ? "Leave out of battle" : "Take into battle"}
        </button>
      )}
    </div>
  );
}
