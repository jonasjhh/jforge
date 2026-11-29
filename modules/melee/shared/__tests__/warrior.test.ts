import { describe, expect, it } from "vitest";
import { chooseCommand } from "@jforge/battle/engine/ai.ts";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { catalogue } from "@jforge/content/catalogue";
import { creatureOf } from "@jforge/rules/core";
import { fireball, firebolt, vanish } from "../content";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
import { applyStatus } from "@jforge/battle/engine/status.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import { GAUGE_FULL } from "@jforge/battle/engine/timeline.ts";
import type {
  BattleState,
  CombatantDef,
  StatusDef,
  Unit,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

/** The catalogue's Warrior, which melee doesn't field, to try its skills. */
const warrior = creatureOf(catalogue(), "class-warrior")! as CombatantDef;
const skillOf = (id: string) => warrior.skills!.find((s) => s.id === id)!;
const provoke = skillOf("provoke");
const ironStance = skillOf("iron-stance");
const secondWind = skillOf("second-wind");
const heavyBlow = skillOf("heavy-blow");
const shieldSlam = skillOf("shield-slam");

const statusOf = (skill: typeof provoke) =>
  (skill.effect as { type: "status"; status: StatusDef }).status;

const WARRIOR = "player-1-0";
const ALLY = "player-3-0";
const FOE = "enemy-2-0";

/**
 * The Warrior (fast) is ready; a soft ally stands beside it; a slow foe
 * reaches everyone and casts Firebolt and Fireball.
 */
function warriorTurn(foe: Partial<CombatantDef> = {}): BattleState {
  const fast = { ...warrior, stats: { ...warrior.stats, speed: 50 } };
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
const provoked = () =>
  act(warriorTurn(), {
    type: "skill",
    skillId: "provoke",
    cell: { side: "player", col: 1, row: 0 },
  }).state;

describe("Provoke", () => {
  it("given the Warrior, when it provokes, then a taunt is put on it for 5 MP", () => {
    const state = warriorTurn();

    const after = act(state, {
      type: "skill",
      skillId: "provoke",
      cell: { side: "player", col: 1, row: 0 },
    }).state;

    const self = unit(after, WARRIOR);
    expect(self.statuses[0]).toMatchObject({ id: "taunt", effect: "taunt" });
    expect(self.mp).toBe(warrior.stats.maxMp - provoke.mpCost);
  });

  it.each([
    ["attacks the ally", { type: "attack", targetId: ALLY }, /provoking/],
    ["attacks the Warrior", { type: "attack", targetId: WARRIOR }, null],
    [
      "casts a single-target skill at the ally",
      {
        type: "skill",
        skillId: firebolt.id,
        cell: { side: "player", col: 3, row: 0 },
      },
      /provoking/,
    ],
    [
      "casts an area skill at the ally",
      {
        type: "skill",
        skillId: fireball.id,
        cell: { side: "player", col: 3, row: 0 },
      },
      null,
    ],
  ] as const)(
    "given the Warrior provoking, when the foe %s, then the check gives %s",
    (_, command, problem) => {
      const state = provoked();

      const result = validateCommand(state, unit(state, FOE), command);

      if (problem) expect(result).toMatch(problem);
      else expect(result).toBeNull();
    },
  );

  it("given a foe that can't reach the provoking Warrior, when it attacks the ally, then it is allowed", () => {
    const short = { columns: 0, depth: 1 } as const;
    const state = warriorTurn({
      weapon: { ...def("x").weapon, ...short, kind: "melee" },
    });
    // The foe stands in column 3, facing the ally only.
    const foe = unit(state, FOE);
    foe.position = { col: 3, row: 0 };
    const self = unit(state, WARRIOR);
    applyStatus(state, self, self, statusOf(provoke), []);

    const problem = validateCommand(state, foe, {
      type: "attack",
      targetId: ALLY,
    });

    expect(problem).toBeNull();
  });

  it("given the provoking Warrior hidden, when the foe attacks the ally, then it is allowed", () => {
    const state = provoked();
    const self = unit(state, WARRIOR);
    applyStatus(state, self, self, statusOf(vanish), []);

    const problem = validateCommand(state, unit(state, FOE), {
      type: "attack",
      targetId: ALLY,
    });

    expect(problem).toBeNull();
  });

  it("given an AI that wants the soft ally, when the Warrior provokes, then it attacks the Warrior", () => {
    const state = provoked();
    const foe = unit(state, FOE);
    foe.skills = [];
    foe.targeting = { finish: 0, wounded: 0, soft: 10, noise: 0 };

    const command = chooseCommand(state, foe);

    expect(command).toEqual({ type: "attack", targetId: WARRIOR });
  });

  it("given the Warrior provoking, when the battle runs on, then the taunt expires after 150", () => {
    let state = provoked();
    const from = state.time;
    let expiredAt: number | null = null;

    while (expiredAt === null && state.time < from + 1000) {
      const step = advance(state, { stopAfterAction: true });
      state = step.state;
      if (
        step.events.some(
          (e) => e.type === "statusExpired" && e.statusId === "taunt",
        )
      ) {
        expiredAt = state.time;
      }
      if (state.ready.length > 0) state = act(state, { type: "wait" }).state;
    }

    expect(expiredAt).not.toBeNull();
    expect(expiredAt! - from).toBeCloseTo(150, 0);
  });

  it.each([
    ["an ally to cover", 1, true],
    ["no ally standing", 0, false],
  ])(
    "given an AI Warrior with %s, when it chooses, then it provokes: %s",
    (_, allyHp, provokes) => {
      const state = warriorTurn();
      const self = unit(state, WARRIOR);
      self.targeting = { finish: 0, wounded: 0, soft: 0, noise: 0 };
      self.skills = [provoke];
      if (!allyHp) unit(state, ALLY).hp = 0;

      const command = chooseCommand(state, self);

      expect(command?.type === "skill" && command.skillId === "provoke").toBe(
        provokes,
      );
    },
  );
});

const SELF = { side: "player", col: 1, row: 0 } as const;
const cast = (skillId: string, state = warriorTurn()) =>
  act(state, { type: "skill", skillId, cell: SELF }).state;

describe("Iron Stance", () => {
  it("given the Warrior beside an ally, when it takes Iron Stance, then only its own defence doubles, for the MP cost", () => {
    const state = warriorTurn();

    const after = cast(ironStance.id, state);

    expect(effectiveStat(unit(after, WARRIOR), "defence")).toBe(
      warrior.stats.defence * 2,
    );
    expect(effectiveStat(unit(after, ALLY), "defence")).toBe(0);
    expect(unit(after, WARRIOR).mp).toBe(
      warrior.stats.maxMp - ironStance.mpCost,
    );
  });
});

describe("Second Wind", () => {
  const hurt = (hp: number) => {
    const state = warriorTurn();
    unit(state, WARRIOR).hp = hp;
    return state;
  };

  it("given the Warrior at 30 HP, when it takes a Second Wind, then it heals a quarter of its max HP", () => {
    const state = hurt(30);

    const after = cast(secondWind.id, state);

    expect(unit(after, WARRIOR).hp).toBe(
      30 + Math.round(warrior.stats.maxHp / 4),
    );
  });

  it("given the Warrior 5 HP short, when it takes a Second Wind, then it stops at max HP", () => {
    const state = hurt(warrior.stats.maxHp - 5);

    const after = cast(secondWind.id, state);

    expect(unit(after, WARRIOR).hp).toBe(warrior.stats.maxHp);
  });

  it.each([
    ["hurt", () => hurt(30), true],
    ["unhurt", () => warriorTurn(), false],
  ])(
    "given the Warrior %s, when the AI values Second Wind, then it is worth casting: %s",
    (_, make, worth) => {
      const state = make();

      const value = skillValue(state, unit(state, WARRIOR), secondWind, SELF);

      expect(value > 0).toBe(worth);
    },
  );
});

describe("Heavy Blow and Shield Slam", () => {
  /** The Warrior's turn, with 10 attack and `defence`, its foe soft. */
  const sturdy = (defence: number) => {
    const state = warriorTurn({
      stats: { ...def("foe").stats, maxHp: 1_000, speed: 1 },
    });
    const self = unit(state, WARRIOR);
    self.base = { ...self.base, attack: 10, defence };
    return state;
  };

  it.each([
    ["Heavy Blow", () => heavyBlow, 15],
    ["Shield Slam", () => shieldSlam, 30],
  ])(
    "given a Warrior of 10 attack and 30 defence, when it previews %s on a soft foe, then it expects %i",
    (_, skill, expected) => {
      const state = sturdy(30);

      const preview = previewDamage(
        unit(state, WARRIOR),
        unit(state, FOE),
        skill(),
      );

      expect(preview?.amount).toBe(expected);
    },
  );

  it.each([
    [24, 0.8 - 0.24],
    [80, 0.8 - 0.5],
  ])(
    "given a Warrior of %i defence, when it slams a foe with 80%% of its gauge, then the foe is left with %f of it",
    (defence, left) => {
      const state = sturdy(defence);
      unit(state, FOE).gauge = 0.8 * GAUGE_FULL;

      const after = act(state, {
        type: "skill",
        skillId: shieldSlam.id,
        cell: { side: "enemy", col: 2, row: 0 },
      }).state;

      expect(unit(after, FOE).gauge).toBeCloseTo(left * GAUGE_FULL);
    },
  );
});
