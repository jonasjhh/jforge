import type { CombatantDef } from "@jforge/battle";
import { jrpgLibrary } from "@jforge/content/jrpg";
import { creatureOf } from "@jforge/rules/core";
import { threatCost } from "./threatCost";

// jrpg's own versions of the catalogue's designs, for fights outside a
// run (the opening battle): compiled from jrpg's content, an enemy with
// what it costs of a battle's budget, as in a run (threatCost.ts).

const library = jrpgLibrary();

/** jrpg's unit of the archetype `archetypeId`, at level 1. */
export function jrpgUnit(archetypeId: string): CombatantDef {
  const design = creatureOf(library, archetypeId);
  if (!design) throw new Error(`jrpg has no archetype ${archetypeId}`);
  const archetype = library.archetypes.find((a) => a.id === archetypeId)!;
  return archetype.kind === "enemy"
    ? { ...design, threat: threatCost(design, archetypeId) }
    : design;
}
