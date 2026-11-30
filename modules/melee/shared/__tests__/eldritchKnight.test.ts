import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import { skillVictims } from "@jforge/battle/engine/skillAim.ts";
import { waveCells, waveFactor } from "@jforge/battle/engine/wave.ts";
import type {
  BattleState,
  Cell,
  CombatantDef,
  Placement,
  Skill,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const skill = (id: string): Skill =>
  catalogue().skills.find((s) => s.id === id)!;
const shadowEdge = skill("shadow-edge");
const umbralSweep = skill("umbral-sweep");
const bloodPact = skill("blood-pact");

/** A fast phalanx with the Eldritch Knight's skills and plenty of MP. */
const phalanx: CombatantDef = {
  ...def("phalanx", {
    maxHp: 200,
    maxMp: 100,
    attack: 40,
    magic: 40,
    speed: 50,
  }),
  skills: [shadowEdge, umbralSweep, bloodPact],
};

/** A slow, sturdy foe that won't act first. */
const foe = (id: string, hp = 1_000) =>
  def(id, { maxHp: hp, speed: 1, attack: 0 });

/** The phalanx at `row` of column 2, its turn ready, with `others` around. */
function phalanxTurn(row: number, others: Placement[]): BattleState {
  return advance(
    createBattle(
      { placements: [place(phalanx, "player", 2, row), ...others] },
      4,
    ),
  ).state;
}

const PHALANX = (row: number) => `player-2-${row}`;
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const self = (row: number): Cell => ({ side: "player", col: 2, row });
const sweep = (s: BattleState, row: number) =>
  act(s, { type: "skill", skillId: umbralSweep.id, cell: self(row) }).state;
const sideRows = (cells: Cell[]) => cells.map((c) => `${c.side}${c.row}`);

describe("Umbral Sweep's wave", () => {
  it("given the phalanx in the front row, when its wave's cells are listed, then they are three columns of every enemy row, front first", () => {
    const state = phalanxTurn(0, [place(foe("a"), "enemy", 2, 0)]);

    const cells = waveCells(unit(state, PHALANX(0)));

    expect(cells).toHaveLength(9);
    expect(new Set(cells.map((c) => c.col))).toEqual(new Set([1, 2, 3]));
    expect([...new Set(sideRows(cells))]).toEqual([
      "enemy0",
      "enemy1",
      "enemy2",
    ]);
  });

  it("given the phalanx in the back row, when its wave's cells are listed, then its own middle and front rows come before the enemy's", () => {
    const state = phalanxTurn(2, [place(foe("a"), "enemy", 2, 0)]);

    const cells = waveCells(unit(state, PHALANX(2)));

    expect([...new Set(sideRows(cells))]).toEqual([
      "player1",
      "player0",
      "enemy0",
      "enemy1",
      "enemy2",
    ]);
  });

  it("given foes in the enemy front and back rows, when the wave's share on each is asked, then the back takes 0.75 x 0.75 of the front", () => {
    const state = phalanxTurn(0, [
      place(foe("front"), "enemy", 2, 0),
      place(foe("back"), "enemy", 2, 2),
    ]);
    const k = unit(state, PHALANX(0));

    const front = waveFactor(k, unit(state, "enemy-2-0"));
    const back = waveFactor(k, unit(state, "enemy-2-2"));

    expect(front).toBe(1);
    expect(back).toBeCloseTo(0.5625);
  });

  it("given an ally in front of the phalanx, when the wave is aimed, then the ally is among its victims", () => {
    const state = phalanxTurn(1, [
      place(foe("ally"), "player", 2, 0),
      place(foe("a"), "enemy", 3, 0),
    ]);

    const victims = skillVictims(
      state,
      unit(state, PHALANX(1)),
      umbralSweep,
      self(1),
    );

    expect(victims.map((v) => v.id).sort()).toEqual([
      "enemy-3-0",
      "player-2-0",
    ]);
  });

  it("given the phalanx, when the wave is aimed at itself, then it may use it", () => {
    const state = phalanxTurn(0, [place(foe("a"), "enemy", 2, 0)]);

    const problem = validateCommand(state, unit(state, PHALANX(0)), {
      type: "skill",
      skillId: umbralSweep.id,
      cell: self(0),
    });

    expect(problem).toBeNull();
  });

  it("given a foe at half HP and one at full, when the wave's damage is previewed, then the hurt one takes x1.75 as much", () => {
    const state = phalanxTurn(0, [
      place(foe("full", 10_000), "enemy", 1, 0),
      place(foe("half", 10_000), "enemy", 3, 0),
    ]);
    unit(state, "enemy-3-0").hp = 5_000;
    const k = unit(state, PHALANX(0));

    const full = previewDamage(k, unit(state, "enemy-1-0"), umbralSweep)!;
    const half = previewDamage(k, unit(state, "enemy-3-0"), umbralSweep)!;

    expect(half.amount / full.amount).toBeCloseTo(1.75, 1);
  });

  it("given a phalanx with no attack, when the wave's damage is previewed, then the magic half still hurts", () => {
    const state = phalanxTurn(0, [place(foe("a"), "enemy", 2, 0)]);
    const k = unit(state, PHALANX(0));
    const weak = { ...k, base: { ...k.base, attack: 0 } };

    const both = previewDamage(k, unit(state, "enemy-2-0"), umbralSweep)!;
    const magicOnly = previewDamage(
      weak,
      unit(state, "enemy-2-0"),
      umbralSweep,
    )!;

    // Not exactly half: the foe's defence and spirit cut the halves apart.
    expect(magicOnly.amount).toBeGreaterThan(0);
    expect(magicOnly.amount).toBeLessThan(both.amount);
  });

  it("given a foe in the enemy front row, when the phalanx sweeps, then it loses HP", () => {
    const state = phalanxTurn(0, [place(foe("a"), "enemy", 2, 0)]);

    const after = sweep(state, 0);

    expect(unit(after, "enemy-2-0").hp).toBeLessThan(1_000);
  });
});

describe("Shadow Edge", () => {
  it("given a foe immune to shadow, when the phalanx cuts it with Shadow Edge, then it takes nothing", () => {
    const immune = { ...foe("a"), resistances: { shadow: 0 } };
    const state = phalanxTurn(0, [place(immune, "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: shadowEdge.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;

    expect(unit(after, "enemy-2-0").hp).toBe(1_000);
  });

  it("given a hurt phalanx, when it cuts a foe with Shadow Edge, then it heals by 30% of the damage dealt", () => {
    const state = phalanxTurn(0, [place(foe("a"), "enemy", 2, 0)]);
    unit(state, PHALANX(0)).hp = 100;

    const after = act(state, {
      type: "skill",
      skillId: shadowEdge.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;

    const dealt = 1_000 - unit(after, "enemy-2-0").hp;
    expect(dealt).toBeGreaterThan(0);
    expect(unit(after, PHALANX(0)).hp).toBe(100 + Math.floor(dealt * 0.3));
  });
});

describe("Blood Pact", () => {
  it("given the phalanx, when it makes a Blood Pact, then it pays 15 HP and its attack rises x1.4", () => {
    const state = phalanxTurn(0, [place(foe("a"), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: bloodPact.id,
      cell: self(0),
    }).state;

    const k = unit(after, PHALANX(0));
    expect(k.hp).toBe(200 - 15);
    expect(k.modifiers).toContainEqual(
      expect.objectContaining({ stat: "attack", op: "mul", value: 1.4 }),
    );
  });
});
