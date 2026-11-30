import { describe, expect, it } from "vitest";
import { createFight } from "../fight";
import {
  RANGED_RANGE,
  attackTicks,
  castable,
  manaCost,
  rangeOf,
  statOf,
  type TimedModifier,
} from "../fighter";
import { at, bow, skill, unit } from "./fighters";

const modifier = (
  stat: TimedModifier["stat"],
  op: TimedModifier["op"],
  value: number,
): TimedModifier => ({ name: "m", stat, op, value, until: 100 });

const fighterWith = (...modifiers: TimedModifier[]) => {
  const f = createFight([at(unit(), "player", { col: 0, row: 0 })], 1)
    .fighters[0]!;
  f.modifiers = modifiers;
  return f;
};

describe("statOf", () => {
  it("given an add and two multipliers on attack, when attack is read, then the add comes first and the rest multiply it", () => {
    const f = fighterWith(
      modifier("attack", "mul", 2),
      modifier("attack", "add", 5),
      modifier("attack", "mul", 1.5),
      modifier("magic", "add", 100),
    );

    const attack = statOf(f, "attack");

    expect(attack).toBe((10 + 5) * 2 * 1.5);
  });

  it("given a cut deeper than the stat, when it is read, then it is 0", () => {
    const f = fighterWith(modifier("speed", "add", -50));

    const speed = statOf(f, "speed");

    expect(speed).toBe(0);
  });
});

describe("attackTicks", () => {
  it.each([
    [10, 10],
    [20, 5],
    [15, 7],
    [40, 3],
    [100, 3],
  ])(
    "given speed %i, when its attack time is found, then it is %i ticks",
    (speed, ticks) => {
      const time = attackTicks(speed);

      expect(time).toBe(ticks);
    },
  );

  it("given no speed, when its attack time is found, then it never attacks", () => {
    const time = attackTicks(0);

    expect(time).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("rangeOf and manaCost", () => {
  it("given a bow and a sword, when their ranges are found, then the bow reaches RANGED_RANGE and the sword the next hex", () => {
    const ranges = [rangeOf(unit({ weapon: bow })), rangeOf(unit())];

    expect(ranges).toEqual([RANGED_RANGE, 1]);
  });

  it("given a skill of 4 MP, when its mana is found, then it is 30 and 5 per MP", () => {
    const mana = manaCost(skill({ type: "teleport" }, { mpCost: 4 }));

    expect(mana).toBe(50);
  });
});

describe("castable", () => {
  it("given skills of every kind, when the castable ones are listed, then only those autob's fight knows are kept, in order", () => {
    const status = (effect: "heal" | "damage" | "shield" | "stealth") =>
      skill(
        {
          type: "status",
          status: {
            id: effect,
            name: effect,
            effect,
            harmful: false,
            stat: "magic",
            power: 1,
            interval: 30,
            ticks: 3,
          },
        },
        { id: `status-${effect}` },
      );
    const skills = [
      skill({ type: "strike", power: 1 }, { id: "strike" }),
      skill({ type: "teleport" }, { id: "teleport" }),
      skill(
        { type: "damage", kind: "magical", element: "fire", power: 1 },
        { id: "damage" },
      ),
      skill({ type: "heal", power: 1 }, { id: "heal" }),
      skill(
        {
          type: "modify",
          modifier: {
            name: "Haste",
            stat: "speed",
            op: "mul",
            value: 1.5,
            duration: 100,
            harmful: false,
          },
        },
        { id: "modify" },
      ),
      skill({ type: "summon", creature: unit() }, { id: "summon" }),
      skill({ type: "restoreMp", amount: 5 }, { id: "restore" }),
      skill(
        { type: "shatter", power: 1, element: "arcane" },
        { id: "shatter" },
      ),
      status("heal"),
      status("damage"),
      status("shield"),
      status("stealth"),
    ];

    const ids = castable(unit({ skills })).map((s) => s.id);

    expect(ids).toEqual([
      "strike",
      "damage",
      "heal",
      "modify",
      "summon",
      "shatter",
      "status-heal",
      "status-damage",
      "status-shield",
    ]);
  });

  it("given a unit with no skills, when the castable ones are listed, then there are none", () => {
    const skills = castable(unit());

    expect(skills).toEqual([]);
  });
});
