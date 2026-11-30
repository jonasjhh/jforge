import {
  nextClasses,
  sourcesOf,
  type Archetype,
  type Library,
} from "@jforge/rules/core";

/** The classes by how many steps they are from a base class. */
interface PathColumns {
  /** Column n holds the classes n steps from a base class. */
  columns: Archetype[][];
  /** Base classes nothing leads on from, and that come from nothing. */
  apart: Archetype[];
}

/**
 * The class graph laid out by depth: a class sits one column after the
 * deepest class it comes from. Classes linked to nothing are set apart.
 */
export function pathColumns(library: Library): PathColumns {
  const classes = library.archetypes.filter((a) => a.kind === "class");
  const leadsOn = new Set(classes.flatMap((a) => a.comesFrom ?? []));
  const depth = new Map<string, number>();
  const depthOf = (a: Archetype): number => {
    const known = depth.get(a.id);
    if (known !== undefined) return known;
    depth.set(a.id, 0); // The graph has no loops; this only guards bad data.
    const d = Math.max(0, ...sourcesOf(library, a).map((s) => depthOf(s) + 1));
    depth.set(a.id, d);
    return d;
  };
  const columns: Archetype[][] = [];
  const apart: Archetype[] = [];
  for (const a of classes) {
    if (sourcesOf(library, a).length === 0 && !leadsOn.has(a.id)) {
      apart.push(a);
      continue;
    }
    const d = depthOf(a);
    (columns[d] ??= []).push(a);
  }
  return { columns: Array.from(columns, (c) => c ?? []), apart };
}

/** One cell of the paths table: a class, or a gap where a path skips a tier. */
export interface PathCell {
  /** The class in this cell; none where the path skips this tier. */
  archetype?: Archetype;
  /** The class this row's path comes to it from, if any. */
  from?: Archetype;
  /** Its tier: the table's column. */
  tier: number;
  /** How many rows the cell spans: every path through it, below it. */
  span: number;
}

/**
 * The class graph as a table with merged cells: a row per path from a
 * base class to a class nothing comes from, one column per tier. A class
 * with two sources is on a path under each. A row holds only the cells
 * that start in it; a cell spans the rows of the paths that share it.
 * Comes with the columns and the classes apart it is laid out from.
 */
export function pathTable(
  library: Library,
): PathColumns & { rows: PathCell[][] } {
  const { columns, apart } = pathColumns(library);
  const tierOf = new Map<string, number>();
  columns.forEach((column, tier) =>
    column.forEach((a) => tierOf.set(a.id, tier)),
  );
  const paths: Archetype[][] = [];
  const walk = (path: Archetype[]) => {
    const last = path[path.length - 1]!;
    const next = nextClasses(library, last.id).filter(
      (a) => (tierOf.get(a.id) ?? -1) > tierOf.get(last.id)!,
    );
    if (next.length === 0) paths.push(path);
    for (const a of next) walk([...path, a]);
  };
  for (const base of columns[0] ?? []) walk([base]);

  const slots = paths.map((path) => {
    const row: (PathCell & { key: string })[] = [];
    let key = "";
    for (let tier = 0; tier < columns.length; tier++) {
      const at = path.findIndex((a) => tierOf.get(a.id) === tier);
      const archetype = path[at];
      key += `/${archetype?.id ?? ""}`;
      row.push({
        tier,
        span: 1,
        key,
        ...(archetype ? { archetype } : {}),
        ...(at > 0 ? { from: path[at - 1] } : {}),
      });
    }
    return row;
  });
  const rows = slots.map((row, r) =>
    row.flatMap(({ key, ...cell }) => {
      if (slots[r - 1]?.[cell.tier]?.key === key) return [];
      let span = 1;
      while (slots[r + span]?.[cell.tier]?.key === key) span++;
      return [{ ...cell, span }];
    }),
  );
  return { columns, apart, rows };
}
