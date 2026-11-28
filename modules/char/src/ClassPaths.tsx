import {
  nextClasses,
  sourcesOf,
  type Archetype,
  type Library,
} from "@jforge/rules/core";
import { Links } from "./Links";
import { UnitIcon } from "./UnitIcon";

interface ClassPathsProps {
  archetype: Archetype;
  library: Library;
  /** Opens another class. */
  onOpen: (id: string) => void;
}

/**
 * Where a class sits in the class graph: what it comes from and becomes.
 * The Paths tab shows the whole graph.
 */
export function ClassPaths({ archetype, library, onOpen }: ClassPathsProps) {
  const links = (label: string, classes: Archetype[], none: string) => (
    <div className="path-step">
      <div className="field-label">{label}</div>
      <Links
        label={label}
        items={classes}
        none={none}
        icon={(a) => <UnitIcon archetype={a} />}
        onOpen={(a) => onOpen(a.id)}
      />
    </div>
  );
  return (
    <fieldset className="group">
      <legend>Class paths</legend>
      <div className="path-steps">
        {links(
          "Comes from (any one)",
          sourcesOf(library, archetype),
          "Nothing: a base class.",
        )}
        {links("Becomes", nextClasses(library, archetype.id), "Nothing yet.")}
      </div>
      <p className="muted small">
        A game decides when a character may take a path.
      </p>
    </fieldset>
  );
}
