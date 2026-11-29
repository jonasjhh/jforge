import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
import type {
  BattleState,
  Cell,
  CombatantDef,
  Placement,
  Skill,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const library = catalogue();
const skill = (id: string): Skill => library.skills.find((s) => s.id === id)!;
const hundredFists = skill("hundred-fists");
const koppoStrike = skill("koppo-strike");
const flyingKick = skill("flying-kick");
const meditate = skill("meditate");
const horseStance = skill("horse-stance");
const fists = library.archetypes.find((a) => a.id === "class-monk")!.weapon;

/** A fast Monk with its skills and plenty of MP. */
const monk: CombatantDef = {
  ...def("monk", { maxHp: 200, maxMp: 100, attack: 30, speed: 50 }, fists),
  skills: [hundredFists, koppoStrike, flyingKick, meditate, horseStance],
};

/** A slow, harmless unit. */
const dummy = (id: string, defence = 10) =>
  def(id, { maxHp: 1_000, speed: 1, attack: 0, defence });

/**
 * The Monk in the front row of column 2, its turn ready, with a far foe
 * in the enemy back corner so the battle can start.
 */
function monkTurn(others: Placement[]): BattleState {
  const far = place(dummy("far"), "enemy", 4, 2);
  return advance(
    createBattle(
      { placements: [place(monk, "player", 2, 0), far, ...others] },
      4,
    ),
  ).state;
}

const MONK = "player-2-0";
const SELF: Cell = { side: "player", col: 2, row: 0 };
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});
const use = (s: BattleState, skillId: string, cell: Cell) =>
  act(s, { type: "skill", skillId, cell });

describe("Hundred Fists", () => {
  it("given a foe, when the Monk unleashes Hundred Fists, then it is hit four times", () => {
    const state = monkTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const { events } = use(state, hundredFists.id, enemyCell(2, 0));

    const hits = events.filter(
      (e) => e.type === "damage" && e.unitId === "enemy-2-0",
    );
    expect(hits).toHaveLength(4);
  });
});

describe("Koppo Strike", () => {
  it("given a heavily armoured foe, when the Monk strikes it, then it loses more than to a plain attack", () => {
    const state = monkTurn([place(dummy("foe", 40), "enemy", 2, 0)]);

    const koppo = use(state, koppoStrike.id, enemyCell(2, 0)).state;
    const plain = act(state, { type: "attack", targetId: "enemy-2-0" }).state;

    expect(unit(koppo, "enemy-2-0").hp).toBeLessThan(
      unit(plain, "enemy-2-0").hp,
    );
  });
});

describe("Flying Kick", () => {
  it("given a foe behind cover in another column, when the Monk kicks it, then it leaps to that column and the foe is hurt", () => {
    const state = monkTurn([
      place(dummy("cover"), "enemy", 1, 0),
      place(dummy("foe"), "enemy", 1, 1),
    ]);

    const after = use(state, flyingKick.id, enemyCell(1, 1)).state;

    expect(unit(after, MONK).position).toEqual({ col: 1, row: 0 });
    expect(unit(after, "enemy-1-1").hp).toBeLessThan(1_000);
    expect(unit(after, "enemy-1-0").hp).toBe(1_000);
  });

  it("given a front-row foe in another column, when the Monk kicks it, then it is pushed back a row", () => {
    const state = monkTurn([place(dummy("foe"), "enemy", 3, 0)]);

    const after = use(state, flyingKick.id, enemyCell(3, 0)).state;

    expect(unit(after, "enemy-3-0").position).toEqual({ col: 3, row: 1 });
  });
});

describe("Meditate", () => {
  it("given the Monk, when it meditates, then it deals x1.3 for 300 game time", () => {
    const state = monkTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const after = use(state, meditate.id, SELF).state;

    const status = unit(after, MONK).statuses.find(
      (s) => s.id === "meditation",
    );
    expect(status).toMatchObject({ dealt: 1.3, taken: 1, interval: 300 });
  });
});

describe("Horse Stance", () => {
  it("given the Monk, when it takes Horse Stance, then it takes x0.7 damage and its speed drops to x0.8", () => {
    const state = monkTurn([place(dummy("foe"), "enemy", 2, 0)]);
    const before = effectiveStat(unit(state, MONK), "speed");

    const after = use(state, horseStance.id, SELF).state;

    const status = unit(after, MONK).statuses.find(
      (s) => s.id === "horseStance",
    );
    expect(status).toMatchObject({ taken: 0.7 });
    expect(effectiveStat(unit(after, MONK), "speed")).toBeCloseTo(before * 0.8);
  });
});
