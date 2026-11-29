import { describe, expect, it } from "vitest";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { CHILL_SLOW } from "@jforge/battle/engine/chill.ts";
import {
  arcaneBlast,
  arcaneExplosion,
  evocation,
  fireball,
  frostLance,
  lightningBolt,
  mage,
  manaShield,
  manaTap,
} from "../content";
import { sufferDamage } from "@jforge/battle/engine/damage.ts";
import { spellPower } from "@jforge/battle/engine/status.ts";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { offenceOf } from "@jforge/battle/engine/threat.ts";
import type {
  BattleEvent,
  BattleState,
  Cell,
  Placement,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

type Damage = Extract<BattleEvent, { type: "damage" }>;

/** The Mage (player 2,2), or a caster of `skills`, waits for a command. */
function mageTurn(
  others: Placement[],
  mp?: number,
  skills = mage.skills,
): BattleState {
  const fast = { ...mage, skills, stats: { ...mage.stats, speed: 50 } };
  const start = createBattle(
    { placements: [place(fast, "player", 2, 2), ...others] },
    1,
  );
  if (mp !== undefined) start.units[0]!.mp = mp;
  return advance(start).state;
}
const foe = (col: number, row: number, maxHp = 10_000) =>
  place(def(`foe${col}${row}`, { maxHp, speed: 1 }), "enemy", col, row);
const at = (col: number, row: number): Cell => ({ side: "enemy", col, row });
const self: Cell = { side: "player", col: 2, row: 2 };
const MAGE = "player-2-2";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;

/** The elemental spells, now the Elementalist's, on the Mage's body. */
const ELEMENTS = [fireball, frostLance, lightningBolt];

describe("Mage skills", () => {
  it("given the Mage, when its skills are listed, then they are Arcane Blast, Mana Shield, Evocation, Arcane Explosion and Mana Tap", () => {
    const skills = mage.skills;

    expect(skills).toEqual([
      arcaneBlast,
      manaShield,
      evocation,
      arcaneExplosion,
      manaTap,
    ]);
  });
});

describe("Arcane Blast", () => {
  const blast = (state: BattleState) =>
    act(state, { type: "skill", skillId: arcaneBlast.id, cell: at(2, 0) });
  if (arcaneBlast.effect.type !== "damage") throw new Error("not damage");
  const effect = arcaneBlast.effect;

  it("given no charges, when the Mage blasts a foe, then it deals arcane damage for 5 MP and gains a charge", () => {
    const state = mageTurn([foe(2, 0)]);

    const { events, state: after } = blast(state);

    const hit = events.find((e): e is Damage => e.type === "damage")!;
    expect(hit.damageType).toBe("arcane");
    expect(unit(after, MAGE).mp).toBe(mage.stats.maxMp - 5);
    expect(unit(after, MAGE).charges).toBe(1);
  });

  it.each([
    [0, 0.9],
    [2, 0.9 * 1.5],
    [4, 0.9 * 2],
  ])(
    "given %s charges, when the blast's power is taken, then it is x%s",
    (charges, expected) => {
      const state = mageTurn([foe(2, 0)]);
      const caster = unit(state, MAGE);
      caster.charges = charges;

      const power = spellPower(effect, unit(state, "enemy-2-0"), 1, caster);

      expect(power).toBeCloseTo(expected);
    },
  );

  it("given two charges, when the Mage blasts, then it pays 1 MP more per charge and holds three", () => {
    const state = mageTurn([foe(2, 0)]);
    unit(state, MAGE).charges = 2;

    const { state: after } = blast(state);

    expect(unit(after, MAGE).mp).toBe(mage.stats.maxMp - 7);
    expect(unit(after, MAGE).charges).toBe(3);
  });

  it("given four charges, when the Mage blasts, then it still holds four", () => {
    const state = mageTurn([foe(2, 0)]);
    unit(state, MAGE).charges = 4;

    const { state: after } = blast(state);

    expect(unit(after, MAGE).charges).toBe(4);
  });

  it.each([
    ["defends", { type: "defend" } as const],
    ["waits", { type: "wait" } as const],
    [
      "casts Evocation",
      { type: "skill", skillId: evocation.id, cell: self } as const,
    ],
  ])("given charges, when the Mage %s, then they are gone", (_, command) => {
    const state = mageTurn([foe(2, 0)], 20);
    unit(state, MAGE).charges = 3;

    const { state: after } = act(state, command);

    expect(unit(after, MAGE).charges).toBeUndefined();
  });
});

describe("Mana Shield", () => {
  /** The Mage under its own Mana Shield, at `mp` MP. */
  function shielded(mp: number) {
    const state = mageTurn([foe(2, 0)]);
    const cast = act(state, {
      type: "skill",
      skillId: manaShield.id,
      cell: self,
    });
    const mageUnit = unit(cast.state, MAGE);
    mageUnit.mp = mp;
    return mageUnit;
  }

  it("given the Mage, when it casts Mana Shield, then it is shielded for 4 MP", () => {
    const state = mageTurn([foe(2, 0)]);

    const { state: after } = act(state, {
      type: "skill",
      skillId: manaShield.id,
      cell: self,
    });

    const mageUnit = unit(after, MAGE);
    expect(mageUnit.statuses.map((s) => s.effect)).toContain("manaShield");
    expect(mageUnit.mp).toBe(mage.stats.maxMp - 4);
  });

  it("given the shield and 30 MP, when 20 damage lands, then it costs 10 MP and no HP", () => {
    const mageUnit = shielded(30);

    const suffered = sufferDamage(mageUnit, 20);

    expect(mageUnit.mp).toBe(20);
    expect(mageUnit.hp).toBe(mage.stats.maxHp);
    expect(suffered.mpSpent).toBe(10);
  });

  it("given the shield and 5 MP, when 20 damage lands, then the MP soaks 10 and HP takes the rest", () => {
    const mageUnit = shielded(5);

    sufferDamage(mageUnit, 20);

    expect(mageUnit.mp).toBe(0);
    expect(mageUnit.hp).toBe(mage.stats.maxHp - 10);
  });
});

describe("Evocation", () => {
  it("given the Mage at 20 MP, when it evokes, then it regains 25 MP for nothing", () => {
    const state = mageTurn([foe(2, 0)], 20);

    const { state: after } = act(state, {
      type: "skill",
      skillId: evocation.id,
      cell: self,
    });

    expect(unit(after, MAGE).mp).toBe(45);
    expect(unit(after, MAGE).hp).toBe(mage.stats.maxHp);
  });
});

describe("Arcane Explosion", () => {
  it("given foes in a plus around the aim, when it explodes, then all five take arcane damage", () => {
    const state = mageTurn([
      foe(2, 1),
      foe(1, 1),
      foe(3, 1),
      foe(2, 0),
      foe(2, 2),
      foe(0, 0),
    ]);

    const { events } = act(state, {
      type: "skill",
      skillId: arcaneExplosion.id,
      cell: at(2, 1),
    });

    const hits = events.filter((e): e is Damage => e.type === "damage");
    expect(hits.map((e) => e.unitId).sort()).toEqual([
      "enemy-1-1",
      "enemy-2-0",
      "enemy-2-1",
      "enemy-2-2",
      "enemy-3-1",
    ]);
    expect(hits.every((e) => e.damageType === "arcane")).toBe(true);
  });
});

describe("Lightning Bolt", () => {
  it("given a column of foes, when the front one is struck by lightning, then it and the one behind are hit with lightning, for the MP cost", () => {
    const state = mageTurn(
      [foe(2, 0), foe(2, 1), foe(2, 2), foe(1, 0)],
      undefined,
      ELEMENTS,
    );

    const { events, state: after } = act(state, {
      type: "skill",
      skillId: lightningBolt.id,
      cell: at(2, 0),
    });

    const hits = events.filter((e): e is Damage => e.type === "damage");
    expect(hits.map((e) => e.unitId).sort()).toEqual([
      "enemy-2-0",
      "enemy-2-1",
    ]);
    expect(hits.every((e) => e.damageType === "lightning")).toBe(true);
    expect(unit(after, MAGE).mp).toBe(mage.stats.maxMp - lightningBolt.mpCost);
  });
});

describe("Mana Tap", () => {
  const tap = (state: BattleState) =>
    act(state, { type: "skill", skillId: manaTap.id, cell: self });

  it("given the Mage at 20 MP, when it taps, then it pays 10 HP for 15 MP", () => {
    const state = mageTurn([foe(2, 0)], 20);

    const { events, state: after } = tap(state);

    expect(unit(after, MAGE).mp).toBe(35);
    expect(unit(after, MAGE).hp).toBe(mage.stats.maxHp - 10);
    expect(events).toContainEqual({
      type: "mpRestored",
      unitId: MAGE,
      amount: 15,
      mp: 35,
    });
  });

  it("given the Mage 5 MP short, when it taps, then it stops at max MP", () => {
    const state = mageTurn([foe(2, 0)], mage.stats.maxMp - 5);

    const { state: after } = tap(state);

    expect(unit(after, MAGE).mp).toBe(mage.stats.maxMp);
  });

  it("given the Mage at full MP, when Mana Tap is checked, then it is refused", () => {
    const state = mageTurn([foe(2, 0)]);

    const problem = validateCommand(state, unit(state, MAGE), {
      type: "skill",
      skillId: manaTap.id,
      cell: self,
    });

    expect(problem).toMatch(/already full/);
  });

  it.each([
    ["can't afford another spell", 3, true],
    ["can afford other spells", 30, false],
  ])(
    "given the Mage %s, when the AI values Mana Tap, then it is worth using: %s",
    (_, mp, worth) => {
      const state = mageTurn([foe(2, 0)], mp);

      const value = skillValue(state, unit(state, MAGE), manaTap, self);

      expect(value > 0).toBe(worth);
    },
  );

  it("given the Mage with and without Mana Tap, when its offense is weighed, then the tap adds nothing", () => {
    const without = offenceOf({ ...mage, skills: mage.skills!.slice(0, 4) });

    const withTap = offenceOf({ ...mage, skills: mage.skills!.slice(0, 5) });

    expect(withTap).toBeCloseTo(without);
  });
});

describe("Frost Lance", () => {
  const cast = (state: BattleState) =>
    act(state, { type: "skill", skillId: frostLance.id, cell: at(2, 0) });

  it("given a sturdy foe, when it is lanced, then it takes cold and is chilled to speed x0.85, for the MP cost", () => {
    const state = mageTurn([foe(2, 0)], undefined, ELEMENTS);
    const before = effectiveStat(unit(state, "enemy-2-0"), "speed");

    const { events, state: after } = cast(state);

    const hit = events.find((e): e is Damage => e.type === "damage")!;
    const chilled = unit(after, "enemy-2-0");
    expect(hit.damageType).toBe("cold");
    expect(chilled.modifiers.map((m) => m.source)).toContain(CHILL_SLOW.name);
    expect(effectiveStat(chilled, "speed")).toBeCloseTo(before * 0.85);
    expect(unit(after, MAGE).mp).toBe(mage.stats.maxMp - frostLance.mpCost);
  });

  it("given a foe at 1 HP, when the lance knocks it out, then no chill is left", () => {
    const state = mageTurn([foe(2, 0, 1)], undefined, ELEMENTS);

    const { state: after } = cast(state);

    expect(unit(after, "enemy-2-0").modifiers).toEqual([]);
  });

  it("given a fresh and a chilled foe, when the AI values the lance, then the fresh one is worth more", () => {
    const value = (s: BattleState) =>
      skillValue(s, unit(s, MAGE), frostLance, at(2, 0));
    const chilled = mageTurn([foe(2, 0)], undefined, ELEMENTS);
    unit(chilled, "enemy-2-0").modifiers.push({
      stat: "speed",
      op: "mul",
      value: CHILL_SLOW.value,
      source: CHILL_SLOW.name,
      harmful: true,
    });
    const already = value(chilled);

    const fresh = value(mageTurn([foe(2, 0)], undefined, ELEMENTS));

    expect(fresh).toBeGreaterThan(already);
  });
});
