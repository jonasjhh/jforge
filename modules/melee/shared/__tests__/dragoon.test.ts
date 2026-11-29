import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import type {
  BattleState,
  CombatantDef,
  Placement,
  Skill,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const library = catalogue();
const skill = (id: string): Skill => library.skills.find((s) => s.id === id)!;
const lancet = skill("lancet");
const breath = skill("dragon-breath");
const roar = skill("dragon-roar");

/** A fast Dragoon with its three skills and 20 attack. */
const dragoon = (mp: number): CombatantDef => ({
  ...def("dragoon", { maxHp: 1_000, maxMp: mp, attack: 20, speed: 50 }),
  skills: [lancet, breath, roar],
});

/** A slow, harmless unit with `mp` MP. */
const dummy = (id: string, mp = 0) =>
  def(id, { maxHp: 1_000, maxMp: mp, speed: 10, attack: 0 });

const DRAGOON = "player-2-0";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;

/** The Dragoon at player (2, 0) against `others`, on its first turn. */
function ready(others: Placement[], mp = 30): BattleState {
  return advance(
    createBattle(
      { placements: [place(dragoon(mp), "player", 2, 0), ...others] },
      4,
    ),
  ).state;
}

describe("Dragoon", () => {
  it("given a Dragoon short of MP, when it lances a foe with 20 MP, then it takes 5 MP from the foe and gains them", () => {
    const state = ready([place(dummy("foe", 20), "enemy", 2, 0)]);
    unit(state, DRAGOON).mp = 10;

    const after = act(state, {
      type: "skill",
      skillId: lancet.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;

    expect(unit(after, "enemy-2-0").mp).toBe(15);
    expect(unit(after, DRAGOON).mp).toBe(9);
  });

  it("given a foe with 2 MP, when the Dragoon lances it, then it takes only those 2", () => {
    const state = ready([place(dummy("foe", 2), "enemy", 2, 0)]);
    unit(state, DRAGOON).mp = 10;

    const after = act(state, {
      type: "skill",
      skillId: lancet.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;

    expect(unit(after, "enemy-2-0").mp).toBe(0);
    expect(unit(after, DRAGOON).mp).toBe(6);
  });

  it("given a Dragoon with full MP, when it lances a foe, then the foe still loses 5 MP but the Dragoon stays at its max", () => {
    const state = ready([place(dummy("foe", 20), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: lancet.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;

    expect(unit(after, "enemy-2-0").mp).toBe(15);
    expect(unit(after, DRAGOON).mp).toBe(30 - lancet.mpCost + 5);
  });

  it("given two foes in a column, when the Dragoon breathes on the front one, then both take fire damage and a foe beside them does not", () => {
    const state = ready([
      place(dummy("front"), "enemy", 2, 0),
      place(dummy("behind"), "enemy", 2, 1),
      place(dummy("beside"), "enemy", 3, 0),
    ]);

    const result = act(state, {
      type: "skill",
      skillId: breath.id,
      cell: { side: "enemy", col: 2, row: 0 },
    });

    const hit = (id: string) => unit(result.state, id).hp < 1_000;
    expect([hit("enemy-2-0"), hit("enemy-2-1"), hit("enemy-3-0")]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("given foes in the front and middle rows, when the Dragoon roars, then only the front row is cowed and staggered", () => {
    const state = ready([
      place(dummy("front"), "enemy", 1, 0),
      place(dummy("middle"), "enemy", 1, 1),
    ]);
    const gauges = state.units.map((u) => [u.id, u.gauge] as const);
    const before = new Map(gauges);

    const after = act(state, {
      type: "skill",
      skillId: roar.id,
      cell: { side: "enemy", col: 1, row: 0 },
    }).state;

    const front = unit(after, "enemy-1-0");
    const middle = unit(after, "enemy-1-1");
    expect(front.statuses.map((s) => s.id)).toContain("cowed");
    expect(front.gauge).toBeLessThan(before.get("enemy-1-0")!);
    expect(middle.statuses).toEqual([]);
    expect(middle.gauge).toBe(before.get("enemy-1-1")!);
  });
});
