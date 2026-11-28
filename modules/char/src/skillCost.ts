import type { Skill } from "@jforge/rules/core";

/** What a skill costs to use, in short: "6 MP", "10 HP", "free". */
export function skillCost(skill: Skill): string {
  const costs = [
    skill.mpCost > 0 ? `${skill.mpCost} MP` : "",
    skill.hpCost ? `${skill.hpCost} HP` : "",
  ].filter(Boolean);
  return costs.length > 0 ? costs.join(" · ") : "free";
}
