import { Portrait } from "@jforge/look";
import type { Archetype } from "@jforge/rules/core";

/** An archetype's portrait, in its side's colour. */
export function UnitIcon({ archetype }: { archetype: Archetype }) {
  return (
    <Portrait
      defId={archetype.portrait}
      className={archetype.kind === "enemy" ? "foe" : ""}
    />
  );
}
