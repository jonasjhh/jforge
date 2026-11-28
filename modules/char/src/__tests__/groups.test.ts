import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { archetypeOf } from "@jforge/rules/core";
import {
  characterGroups,
  classGroups,
  gearGroups,
  rowGroups,
  skillGroups,
} from "../groups";

const library = catalogue();
const classes = library.archetypes.filter((a) => a.kind === "class");

describe("groups", () => {
  it("given a class that comes from nothing but leads on, when it is grouped, then it is a base class", () => {
    const leadsOn = new Set(classes.flatMap((a) => a.comesFrom ?? []));
    const base = classes.find(
      (a) => (a.comesFrom ?? []).length === 0 && leadsOn.has(a.id),
    )!;

    const group = classGroups(library).groupOf(base);

    expect(group).toBe("Base classes");
  });

  it("given a class one step from a base, when it is grouped, then it is in Step 1", () => {
    const grouping = classGroups(library);
    const step = classes.find((a) =>
      (a.comesFrom ?? []).some(
        (id) =>
          grouping.groupOf(classes.find((c) => c.id === id)!) ===
          "Base classes",
      ),
    )!;

    const group = grouping.groupOf(step);

    expect(group).toMatch(/^Step \d+$/);
    expect(grouping.order).toContain(group);
  });

  it("given every class, when they are grouped, then each group is one the list orders", () => {
    const grouping = classGroups(library);

    const groups = classes.map(grouping.groupOf);

    expect(groups.every((g) => grouping.order.includes(g))).toBe(true);
  });

  it("given an enemy that prefers the back row, when it is grouped, then it is under Back row", () => {
    const enemy = library.archetypes.find(
      (a) => a.kind === "enemy" && a.preferredRow === 2,
    )!;

    const group = rowGroups.groupOf(enemy);

    expect(group).toBe("Back row");
  });

  it("given the characters, when they are grouped, then enemies' are apart from the party's", () => {
    const grouping = characterGroups(library);

    const wrong = library.characters.filter(
      (c) =>
        (grouping.groupOf(c) === "Enemies") !==
        (archetypeOf(library, c)?.kind === "enemy"),
    );

    expect(wrong).toEqual([]);
  });

  it("given a skill on enemies and gear for the armour slot, when they are grouped, then each is under its heading", () => {
    const skill = library.skills.find((s) => s.target === "enemy")!;
    const armour = library.gear.find((g) => g.slot === "armour")!;

    const groups = [skillGroups.groupOf(skill), gearGroups.groupOf(armour)];

    expect(groups).toEqual(["On enemies", "Armour"]);
  });
});
