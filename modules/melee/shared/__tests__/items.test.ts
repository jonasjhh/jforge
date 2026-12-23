import { describe, expect, it } from "vitest";
import {
  act,
  advance,
  createBattle,
  itemsFor,
  previewDamage,
  type BattleState,
  type Cell,
  type Item,
  type Skill,
} from "@jforge/battle";
import { effectSummary } from "@jforge/rules/core";
import { def, place } from "./helpers";

const item = (id: string, changes: Partial<Skill>): Skill => ({
  id,
  name: id,
  description: "",
  mpCost: 0,
  target: "ally",
  area: "single",
  effect: { type: "heal", power: 0.4, of: "maxHp" },
  ...changes,
});
const potion = item("potion", {});
const feather = item("feather", {
  effect: { type: "revive", power: 0.4, of: "maxHp" },
});
const flask = item("flask", {
  target: "any",
  area: "near",
  effect: {
    type: "damage",
    kind: "magical",
    element: "fire",
    power: 30,
    flat: true,
  },
});

/** The hero waits for a command, with the friend at cell 1 at `hp` HP. */
function waiting(items: Item[] | undefined, hp = 10, magic = 0): BattleState {
  const state = createBattle(
    {
      placements: [
        place(def("hero", { speed: 50, magic }), "player", 0),
        place(def("friend", { maxHp: 200, speed: 1 }), "player", 1),
        place(def("foe", { maxHp: 500, speed: 1 }), "enemy", 0),
        place(def("other", { maxHp: 500, speed: 1 }), "enemy", 1),
      ],
      ...(items ? { items } : {}),
    },
    1,
  );
  state.units[1]!.hp = hp;
  return advance(state).state;
}
const cell = (side: Cell["side"], col: number): Cell => ({ side, col, row: 0 });
const using = (itemId: string, at: Cell) =>
  ({ type: "item", itemId, cell: at }) as const;

describe("items", () => {
  it("given two potions, when one is used on a friend, then it heals them by their max HP, one is left and the turn is over", () => {
    const state = waiting([{ skill: potion, count: 2 }]);

    const { state: after } = act(state, using("potion", cell("player", 1)));

    expect(after.units[1]!.hp).toBe(10 + 80);
    expect(after.items[0]!.count).toBe(1);
    expect(after.units[0]!.gauge).toBe(0);
    expect(after.phase.kind).toBe("running");
  });

  it("given the last potion, when it is used, then none is left to use but the setup keeps its own", () => {
    const items = [{ skill: potion, count: 1 }];
    const state = waiting(items);

    const { state: after } = act(state, using("potion", cell("player", 1)));

    expect(after.items).toEqual([{ skill: potion, count: 0 }]);
    expect(itemsFor(after, after.units[0]!)).toEqual([]);
    expect(items[0]!.count).toBe(1);
  });

  it("given a fallen friend, when a feather is used by someone without magic, then they are back with a share of their max HP", () => {
    const state = waiting([{ skill: feather, count: 1 }], 0);

    const { state: after } = act(state, using("feather", cell("player", 1)));

    expect(after.units[1]!.hp).toBe(80);
  });

  it("given heroes with and without magic, when they throw a flask, then it deals the same to the aimed foe and the one beside it, as previewed", () => {
    const lost = [0, 40].map((magic) => {
      const state = waiting([{ skill: flask, count: 1 }], 10, magic);
      const { state: after } = act(state, using("flask", cell("enemy", 0)));
      return after.units.slice(2).map((u) => 500 - u.hp);
    });
    const state = waiting([{ skill: flask, count: 1 }], 10, 40);
    const preview = previewDamage(state.units[0]!, state.units[2]!, flask);

    expect(lost[0]).toEqual(lost[1]);
    expect(Math.min(...lost[0]!)).toBeGreaterThanOrEqual(27);
    expect(Math.max(...lost[0]!)).toBeLessThanOrEqual(33);
    expect(preview!.amount).toBe(30);
  });

  it.each([
    ["an item that isn't there", undefined, "potion", 1],
    ["an item used up", [{ skill: potion, count: 0 }], "potion", 1],
    ["a feather for the living", [{ skill: feather, count: 1 }], "feather", 1],
  ])("given %s, when it is used, then it is refused", (_, items, id, col) => {
    const state = waiting(items);

    const attempt = () => act(state, using(id, cell("player", col)));

    expect(attempt).toThrow();
  });

  it("given items in the battle, when a foe's or a summon's are listed, then there are none", () => {
    const state = waiting([{ skill: potion, count: 1 }]);
    const summon = { ...state.units[0]!, summonedBy: "player-1-0" };

    const listed = [state.units[2]!, summon].map((u) => itemsFor(state, u));

    expect(listed).toEqual([[], []]);
  });

  it("given a flask and a feather, when they are summed up, then the words don't mention magic", () => {
    const words = [flask, feather].map((s) => effectSummary(s));

    expect(words[0]).toContain("30 fire damage");
    expect(words[1]).toContain("max HP");
    expect(words.join()).not.toContain("magic");
  });
});
