import { describe, expect, it } from "vitest";
import { chooseCommand } from "@jforge/battle/engine/ai.ts";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import {
  aegis,
  cleave,
  execute,
  fighter,
  fireball,
  firebolt,
  lastRites,
  mightySwing,
  petrifySkill,
  playerTypes,
  rend,
  warCry,
} from "../content";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
import { applyStatus } from "@jforge/battle/engine/status.ts";
import type {
  BattleState,
  CombatantDef,
  StatusDef,
  Unit,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const statusOf = (skill: typeof execute) =>
  (skill.effect as { type: "status"; status: StatusDef }).status;

const FIGHTER = "player-1-0";
const ALLY = "player-3-0";
const FOE = "enemy-2-0";

/**
 * The Fighter (fast) is ready; a soft ally stands beside it; a slow foe
 * reaches everyone and casts Firebolt and Fireball.
 */
function fighterTurn(foe: Partial<CombatantDef> = {}): BattleState {
  const fast = { ...fighter, stats: { ...fighter.stats, speed: 50 } };
  return advance(
    createBattle(
      {
        placements: [
          place(fast, "player", 1, 0),
          place(def("ally", { speed: 1, defence: 0 }), "player", 3, 0),
          place(
            {
              ...def("foe", { speed: 1, maxMp: 99, magic: 10 }),
              skills: [firebolt, fireball],
              ...foe,
            },
            "enemy",
            2,
            0,
          ),
        ],
      },
      1,
    ),
  ).state;
}

const unit = (s: BattleState, id: string): Unit =>
  s.units.find((u) => u.id === id)!;

const SELF = { side: "player", col: 1, row: 0 } as const;
const cast = (skillId: string, state = fighterTurn()) =>
  act(state, { type: "skill", skillId, cell: SELF }).state;

describe("the Fighter's skills", () => {
  it("given the Fighter, when its skills are listed, then they are five, none of them another class's", () => {
    const others = playerTypes
      .filter((t) => t !== fighter)
      .flatMap((t) => t.skills ?? []);

    const skills = fighter.skills!;

    expect(skills).toEqual([cleave, rend, warCry, mightySwing, execute]);
    expect(skills.filter((s) => others.includes(s))).toEqual([]);
  });
});

describe("War Cry", () => {
  it("given the Fighter beside an ally, when it cries, then both their attacks rise x1.3 and the foe's doesn't", () => {
    const before = fighterTurn();

    const after = cast(warCry.id, before);

    const attack = (s: BattleState, id: string) =>
      effectiveStat(unit(s, id), "attack");
    expect(attack(after, FIGHTER)).toBeCloseTo(attack(before, FIGHTER) * 1.3);
    expect(attack(after, ALLY)).toBeCloseTo(attack(before, ALLY) * 1.3);
    expect(attack(after, FOE)).toBe(attack(before, FOE));
  });
});

describe("Mighty Swing", () => {
  it("given the Fighter, when it swings, then the foe is untouched until the wind-up ends and then takes the blow", () => {
    const state = fighterTurn({
      stats: { ...def("foe").stats, maxHp: 1_000, speed: 1 },
    });

    const started = act(state, {
      type: "skill",
      skillId: mightySwing.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;
    const before = unit(started, FOE).hp;
    let landed = started;
    while (unit(landed, FIGHTER).casting) {
      landed = advance(landed, { stopAfterAction: true }).state;
      if (landed.ready.length > 0) landed = act(landed, { type: "wait" }).state;
    }

    expect(before).toBe(1_000);
    expect(unit(landed, FOE).hp).toBeLessThan(1_000);
  });
});

describe("Execute", () => {
  const AT_FOE = { side: "enemy", col: 2, row: 0 } as const;
  /** The Fighter's turn, its foe at `hp` of 100. */
  const foeAt = (hp: number, foe: Partial<CombatantDef> = {}) => {
    const state = fighterTurn(foe);
    unit(state, FOE).hp = hp;
    return state;
  };
  const executed = (state: BattleState) =>
    act(state, { type: "skill", skillId: execute.id, cell: AT_FOE }).state;
  const check = (state: BattleState) =>
    validateCommand(state, unit(state, FIGHTER), {
      type: "skill",
      skillId: execute.id,
      cell: AT_FOE,
    });

  it.each([
    ["at 25 of 100 HP", 25, {}, /isn't hurt enough/],
    ["a boss at 10 HP", 10, { boss: true }, /too mighty/],
    ["at 10 HP", 10, {}, null],
  ] as const)(
    "given a foe %s, when the Fighter aims Execute at it, then the check gives %s",
    (_, hp, foe, problem) => {
      const state = foeAt(hp, foe);

      const result = check(state);

      if (problem) expect(result).toMatch(problem);
      else expect(result).toBeNull();
    },
  );

  it("given a foe at 10 HP turned to stone, when the Fighter aims Execute at it, then it is refused", () => {
    const state = foeAt(10);
    const foe = unit(state, FOE);
    applyStatus(state, foe, foe, statusOf(petrifySkill), []);

    const result = check(state);

    expect(result).toMatch(/turned to stone/);
  });

  it("given a shielded foe at 15 HP, when the Fighter executes it, then it falls and its shield is untouched", () => {
    const state = foeAt(15);
    const foe = unit(state, FOE);
    applyStatus(state, foe, foe, statusOf(aegis), []);
    foe.statuses[0]!.amount = 500;

    const after = executed(state);

    expect(unit(after, FOE).hp).toBe(0);
    expect(unit(after, FIGHTER).mp).toBe(fighter.stats.maxMp - execute.mpCost);
  });

  it("given a foe at 15 HP under Last Rites, when the Fighter executes it, then it holds on at 1 HP", () => {
    const state = foeAt(15);
    const foe = unit(state, FOE);
    applyStatus(state, foe, foe, statusOf(lastRites), []);

    const after = executed(state);

    expect(unit(after, FOE).hp).toBe(1);
  });

  it("given a foe at 15 HP immune to slashes, when the Fighter executes it, then it takes nothing", () => {
    const state = foeAt(15, { resistances: { slash: 0 } });

    const after = executed(state);

    expect(unit(after, FOE).hp).toBe(15);
  });

  it("given an AI Fighter and a foe at 10 HP, when it chooses, then it executes the foe", () => {
    const state = foeAt(10, {
      stats: { ...def("foe").stats, defence: 500, speed: 1 },
    });
    const self = unit(state, FIGHTER);
    self.skills = [execute];

    const command = chooseCommand(state, self);

    expect(command).toMatchObject({ type: "skill", skillId: execute.id });
  });
});
