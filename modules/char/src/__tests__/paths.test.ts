import { describe, expect, it } from "vitest";
import {
  blankArchetype,
  emptyLibrary,
  type Archetype,
  type Library,
} from "@jforge/rules/core";
import { pathColumns, pathTable, type PathCell } from "../paths";

const type = (
  id: string,
  comesFrom?: string[],
  kind: Archetype["kind"] = "class",
): Archetype => ({
  ...blankArchetype(id, kind),
  ...(comesFrom ? { comesFrom } : {}),
});
const library = (...archetypes: Archetype[]): Library => ({
  ...emptyLibrary(),
  archetypes,
});
const ids = (list: Archetype[]) => list.map((a) => a.id);
/** Each row's cells as "id×span" (or "-×span" for a gap), "<from" when known. */
const cells = (rows: PathCell[][]) =>
  rows.map((row) =>
    row.map(
      (c) =>
        `${c.archetype?.id ?? "-"}×${c.span}${c.from ? `<${c.from.id}` : ""}`,
    ),
  );

describe("pathColumns", () => {
  it("given a base, a step and a step after it, when laid out, then each is a column further", () => {
    const lib = library(type("a"), type("b", ["a"]), type("c", ["b"]));

    const { columns } = pathColumns(lib);

    expect(columns.map(ids)).toEqual([["a"], ["b"], ["c"]]);
  });

  it("given a class from a base and from a step, when laid out, then it sits after the deeper one", () => {
    const lib = library(type("a"), type("b", ["a"]), type("c", ["a", "b"]));

    const { columns } = pathColumns(lib);

    expect(columns.map(ids)).toEqual([["a"], ["b"], ["c"]]);
  });

  it("given a class linked to nothing and an enemy, when laid out, then the class is set apart and the enemy left out", () => {
    const lib = library(
      type("a"),
      type("b", ["a"]),
      type("lone"),
      type("goblin", undefined, "enemy"),
    );

    const { columns, apart } = pathColumns(lib);

    expect(columns.flat().map((a) => a.id)).toEqual(["a", "b"]);
    expect(ids(apart)).toEqual(["lone"]);
  });

  it("given two classes that lead to each other, when laid out, then it still ends", () => {
    const lib = library(type("a", ["b"]), type("b", ["a"]));

    const { columns } = pathColumns(lib);

    expect(columns.flat()).toHaveLength(2);
  });
});

describe("pathTable", () => {
  it("given a base with two classes from it, one with two of its own, when tabled, then the shared cells span the rows below them", () => {
    const lib = library(
      type("a"),
      type("b", ["a"]),
      type("c", ["a"]),
      type("d", ["b"]),
      type("e", ["b"]),
    );

    const { rows } = pathTable(lib);

    expect(cells(rows)).toEqual([
      ["a×3", "b×2<a", "d×1<b"],
      ["e×1<b"],
      ["c×1<a", "-×1"],
    ]);
  });

  it("given a class from two classes, when tabled, then it is on a row under each", () => {
    const lib = library(
      type("a"),
      type("b", ["a"]),
      type("c", ["a"]),
      type("d", ["b", "c"]),
    );

    const { rows } = pathTable(lib);

    expect(cells(rows)).toEqual([
      ["a×2", "b×1<a", "d×1<b"],
      ["c×1<a", "d×1<c"],
    ]);
  });

  it("given a class from a base and from a class after it, when tabled, then its row under the base leaves the tier between empty", () => {
    const lib = library(type("a"), type("b", ["a"]), type("c", ["a", "b"]));

    const { rows } = pathTable(lib);

    expect(cells(rows)).toEqual([
      ["a×2", "b×1<a", "c×1<b"],
      ["-×1", "c×1<a"],
    ]);
  });

  it("given only classes linked to nothing, when tabled, then there are no rows", () => {
    const lib = library(type("a"), type("b"));

    const { rows } = pathTable(lib);

    expect(rows).toEqual([]);
  });
});
