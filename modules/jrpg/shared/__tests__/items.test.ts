import { describe, expect, it } from "vitest";
import { ITEMS } from "@jforge/content/jrpg";
import { skillProblems } from "@jforge/rules/core";
import {
  MAX_ITEMS,
  battleFor,
  buyItem,
  itemPrice,
  itemSkill,
  parseRun,
  roadOf,
  startRun,
  winBattle,
  type Encounter,
  type Run,
} from "../run";
import { pair } from "./pair";

const POTION = "item-healing-potion";
const find = (id: string) => ITEMS.find((i) => i.skill.id === id)!;
const battle: Encounter = {
  kind: "battle",
  difficulty: "easy",
  seed: 5,
  rank: "normal",
};
/** Aldric and Mira in town, or on the road to `encounters`. */
const at = (changes: Partial<Run> = {}, encounters: Encounter[] = []): Run => ({
  ...startRun(null, 1),
  items: {},
  party: pair(),
  map: roadOf(encounters),
  position: 0,
  path: [0],
  ...changes,
});

describe("ITEMS", () => {
  it.each(ITEMS.map((i) => [i.skill.name, i] as const))(
    "given the %s, when it is looked at, then it is a free, sound skill with its number in its words",
    (_, item) => {
      const skill = itemSkill(item, 1);

      expect(skillProblems(skill)).toEqual([]);
      expect(skill.mpCost).toBe(0);
      expect(skill.castTime).toBeUndefined();
      expect(skill.description).not.toContain("{");
    },
  );

  it("given a level-1 and a level-11 party, when a flask and an ether are made for them, then both do 1.8 times as much at level 11", () => {
    const numbers = [1, 11].map((level) =>
      ["item-fire-flask", "item-ether"].map((id) => {
        const { effect } = itemSkill(find(id), level);
        return effect.type === "damage"
          ? effect.power
          : effect.type === "restoreMp" && effect.amount;
      }),
    );

    expect(numbers).toEqual([
      [26, 20],
      [47, 36],
    ]);
  });
});

describe("START_ITEMS", () => {
  it("given a new run, when its first battle is set up, then two Healing Potions come along", () => {
    const run = startRun(null, 1);

    const { items } = battleFor(run)!;

    expect(items!.map((i) => [i.skill.name, i.count])).toEqual([
      ["Healing Potion", 2],
    ]);
  });
});

describe("buyItem", () => {
  it("given just enough gold in the second town, when a potion is bought, then it is carried and costs twice the first town's price", () => {
    const price = itemPrice(find(POTION), at({ depth: 2 }));
    const run = at({ depth: 2, gold: price });

    const after = buyItem(run, POTION);

    expect(price).toBe(2 * find(POTION).price);
    expect(after).toMatchObject({ gold: 0, items: { [POTION]: 1 } });
  });

  it.each([
    ["a coin short", at({ gold: find(POTION).price - 1 }), POTION],
    [
      "carrying the most",
      at({ gold: 999, items: { [POTION]: MAX_ITEMS } }),
      POTION,
    ],
    ["on the road", at({ gold: 999 }, [battle]), POTION],
    ["asking for something unknown", at({ gold: 999 }), "item-moon"],
  ])(
    "given a party %s, when it buys an item, then nothing changes",
    (_, run, id) => {
      const after = buyItem(run, id);

      expect(after).toBe(run);
    },
  );
});

describe("items in battle", () => {
  it("given two potions and no ethers left, when a battle is set up, then only the potions come along", () => {
    const run = at({ items: { [POTION]: 2, "item-ether": 0 } }, [battle]);

    const setup = battleFor(run)!;

    expect(setup.items!.map((i) => [i.skill.id, i.count])).toEqual([
      [POTION, 2],
    ]);
  });

  it("given a potion used in a won battle, when the run goes on, then it has one fewer", () => {
    const run = at({ items: { [POTION]: 2 } }, [battle, battle]);
    const [potions] = battleFor(run)!.items!;

    const won = winBattle(run, [{ ...potions!, count: 1 }])!.run;

    expect(won.items).toEqual({ [POTION]: 1 });
  });

  it("given a battle won without word of its items, when the run goes on, then it has them all", () => {
    const run = at({ items: { [POTION]: 2 } }, [battle, battle]);

    const won = winBattle(run)!.run;

    expect(won.items).toEqual({ [POTION]: 2 });
  });
});

describe("parseRun with items", () => {
  it.each([
    ["no items", null],
    ["a count that isn't a number", { [POTION]: "2" }],
  ])(
    "given a save with %s, when it is parsed, then there is no run",
    (_, items) => {
      const text = JSON.stringify({ ...startRun(null, 1), items });

      const run = parseRun(text);

      expect(run).toBeNull();
    },
  );
});
