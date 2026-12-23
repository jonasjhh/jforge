import type { Cell, Side, Skill, Unit } from "../engine";
import { aimHint, targetHint, victimSummary } from "./labels";

/** What the chosen skill will do: whom to aim at, then whom it hits. */
interface SkillPromptProps {
  skill: Skill;
  aim: Cell | null;
  victims: Unit[];
  casterSide: Side;
  /** The skill is an item's. */
  item?: boolean;
}

export function SkillPrompt({
  skill,
  aim,
  victims,
  casterSide,
  item,
}: SkillPromptProps) {
  if (skill.area === "single") {
    return (
      <p>
        <strong>{skill.name}</strong> — {targetHint(skill)}.
      </p>
    );
  }
  if (!aim) {
    return (
      <p>
        <strong>{skill.name}</strong> — {aimHint(skill)}.
        {skill.castTime && (
          <span className="muted">
            {" "}
            It lands after a delay: whoever stands in the zone then is hit.
          </span>
        )}
      </p>
    );
  }
  const { hits, friends } = victimSummary(victims, casterSide);
  return (
    <p>
      <strong>{skill.name}</strong> {hits}
      {friends.length > 0 && (
        <span className="warn"> and {friends.join(", ")}!</span>
      )}
      {victims.length > 0 && friends.length === 0 && "."}{" "}
      <span className="muted">Tap again to {item ? "use it" : "cast"}.</span>
    </p>
  );
}
