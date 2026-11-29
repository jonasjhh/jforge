import {
  effectSummary,
  isSpell,
  skillProblems,
  type Archetype,
  type Library,
  type Skill,
} from "@jforge/rules/core";
import { Hero } from "./Hero";
import { Links } from "./Links";
import { skillCost } from "./skillCost";
import { UnitIcon } from "./UnitIcon";

interface SkillViewProps {
  skill: Skill;
  library: Library;
  onOpenArchetype: (archetype: Archetype) => void;
}

/** A skill: what it costs, whom it aims at, what it does and who has it. */
export function SkillView({ skill, library, onOpenArchetype }: SkillViewProps) {
  const problems = skillProblems(skill, library);
  const { effect } = skill;
  const summon =
    effect.type === "summon"
      ? library.archetypes.find((a) => a.id === effect.source?.archetypeId)
      : undefined;
  return (
    <>
      <Hero
        name={skill.name}
        badges={[
          isSpell(skill) ? "spell" : "skill",
          skillCost(skill),
          `aims at ${skill.target}`,
          skill.area === "single" ? "" : skill.area,
        ]}
      />
      {skill.description && <p className="description">{skill.description}</p>}
      <p className="callout">
        <span className="fact-label">Does:</span> {effectSummary(skill)}
      </p>
      {summon && (
        <fieldset className="group">
          <legend>Puts in</legend>
          <Links
            label="Puts in"
            items={[summon]}
            none="Nothing."
            icon={(a) => <UnitIcon archetype={a} />}
            onOpen={onOpenArchetype}
          />
        </fieldset>
      )}
      {problems.length > 0 && (
        <ul className="bad problems" aria-label="Problems">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <fieldset className="group">
        <legend>Known by</legend>
        <Links
          label="Known by"
          items={library.archetypes.filter((a) => a.skills.includes(skill.id))}
          none="No one here."
          icon={(a) => <UnitIcon archetype={a} />}
          onOpen={onOpenArchetype}
        />
      </fieldset>
    </>
  );
}
