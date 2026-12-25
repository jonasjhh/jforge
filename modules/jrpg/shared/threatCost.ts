import { estimateThreat, type CombatantDef } from "@jforge/battle";

// What an enemy takes of a battle's budget (threatBudget): its estimated
// threat, and more for the kinds that play stronger than the estimate
// says. Fewer of those come; each is as strong as ever.

/** Enemies that heal or raise others. */
export const HEALER_COST = 1.3;
/** Enemies that hurt from afar, with a ranged weapon or a damage spell. */
export const RANGED_COST = 1.2;
/** Enemies with a cost of their own, by archetype id. */
export const OWN_COST: Record<string, number> = { "enemy-raider": 1.1 };

/** Whether it heals or raises others, not only itself. */
function isHealer({ skills = [] }: CombatantDef): boolean {
  return skills.some(
    ({ effect, target }) =>
      target !== "self" &&
      (effect.type === "heal" ||
        effect.type === "revive" ||
        (effect.type === "status" && effect.status.effect === "heal")),
  );
}

/** Whether it hurts from afar. */
function isRanged({ weapon, skills = [] }: CombatantDef): boolean {
  return (
    weapon.kind === "ranged" || skills.some((s) => s.effect.type === "damage")
  );
}

/** How much more than its estimate an enemy costs: its highest, not all. */
export function costFactor(def: CombatantDef, archetypeId: string): number {
  return Math.max(
    OWN_COST[archetypeId] ?? 1,
    isHealer(def) ? HEALER_COST : 1,
    isRanged(def) ? RANGED_COST : 1,
  );
}

/** What the enemy `def`, of this archetype, takes of a battle's budget. */
export function threatCost(def: CombatantDef, archetypeId: string): number {
  return estimateThreat(def) * costFactor(def, archetypeId);
}
