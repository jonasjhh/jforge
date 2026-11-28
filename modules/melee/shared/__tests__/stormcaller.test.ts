import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { chooseCommand } from "@jforge/battle/engine/ai.ts";
import { GAUGE_FULL } from "@jforge/battle/engine/timeline.ts";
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
const chainLightning = skill("chain-lightning");
const stormCloud = skill("storm-cloud");
const thunderclap = skill("thunderclap");

/** A fast Stormcaller with its skills and plenty of MP. */
const stormcaller: CombatantDef = {
  ...def("stormcaller", { maxHp: 200, maxMp: 100, magic: 30, speed: 50 }),
  skills: [chainLightning, stormCloud, thunderclap],
};

/** A harmless foe with `maxHp`, a little slower than the Stormcaller. */
const foe = (id: string, maxHp = 1_000) =>
  def(id, { maxHp, speed: 40, attack: 0 });

/** The Stormcaller in the back row of column 2, its turn ready. */
function stormcallerTurn(others: Placement[]): BattleState {
  return advance(
    createBattle(
      { placements: [place(stormcaller, "player", 2, 2), ...others] },
      4,
    ),
  ).state;
}

const STORMCALLER = "player-2-2";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const lost = (before: BattleState, after: BattleState, id: string) =>
  unit(before, id).hp - unit(after, id).hp;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});

describe("Chain Lightning", () => {
  it("given a row of foes, when Chain Lightning hits one, then it jumps twice to the weakest not yet hit and spares the rest", () => {
    // From the target the weakest neighbour is the 500 HP foe; from that
    // one the target would be weakest again, but it was hit already.
    const state = stormcallerTurn([
      place(foe("far", 999), "enemy", 0, 0),
      place(foe("weak", 500), "enemy", 1, 0),
      place(foe("target"), "enemy", 2, 0),
      place(foe("spared", 900), "enemy", 3, 0),
    ]);

    const after = act(state, {
      type: "skill",
      skillId: chainLightning.id,
      cell: enemyCell(2, 0),
    }).state;

    expect(lost(state, after, "enemy-2-0")).toBeGreaterThan(0);
    expect(lost(state, after, "enemy-1-0")).toBeGreaterThan(0);
    expect(lost(state, after, "enemy-0-0")).toBeGreaterThan(0);
    expect(lost(state, after, "enemy-3-0")).toBe(0);
  });

  it("given a lone foe, when Chain Lightning hits it, then it has nowhere to jump", () => {
    const state = stormcallerTurn([place(foe("target"), "enemy", 2, 0)]);

    const { events } = act(state, {
      type: "skill",
      skillId: chainLightning.id,
      cell: enemyCell(2, 0),
    });

    const hits = events.filter((e) => e.type === "damage");
    expect(hits).toHaveLength(1);
  });

  it("given a crowd of foes for an AI Stormcaller, when it picks a command, then it casts Chain Lightning", () => {
    const enemyStormcaller = {
      ...stormcaller,
      skills: [chainLightning],
    };
    const state = advance(
      createBattle(
        {
          placements: [
            place(enemyStormcaller, "enemy", 2, 2),
            place(foe("a", 300), "player", 1, 0),
            place(foe("b", 300), "player", 2, 0),
            place(foe("c", 300), "player", 3, 0),
          ],
        },
        4,
      ),
    ).state;

    const command = chooseCommand(state, unit(state, "enemy-2-2"));

    expect(command).toMatchObject({
      type: "skill",
      skillId: chainLightning.id,
    });
  });
});

describe("Storm Cloud", () => {
  it("given foes in and around a plus, when Storm Cloud covers it, then each foe in the plus is struck over time and the one outside is not", () => {
    const state = stormcallerTurn([
      place(foe("centre"), "enemy", 2, 1),
      place(foe("left"), "enemy", 1, 1),
      place(foe("front"), "enemy", 2, 0),
      place(foe("corner"), "enemy", 1, 0),
    ]);

    const after = act(state, {
      type: "skill",
      skillId: stormCloud.id,
      cell: enemyCell(2, 1),
    }).state;

    const clouded = (id: string) =>
      unit(after, id).statuses.some((s) => s.id === "storm-cloud");
    expect(clouded("enemy-2-1")).toBe(true);
    expect(clouded("enemy-1-1")).toBe(true);
    expect(clouded("enemy-2-0")).toBe(true);
    expect(clouded("enemy-1-0")).toBe(false);
  });
});

describe("Thunderclap", () => {
  it("given a foe in the middle row, when Thunderclap is aimed at it, then it is refused", () => {
    const state = stormcallerTurn([
      place(foe("front"), "enemy", 2, 0),
      place(foe("middle"), "enemy", 1, 1),
    ]);

    const error = validateCommand(state, unit(state, STORMCALLER), {
      type: "skill",
      skillId: thunderclap.id,
      cell: enemyCell(1, 1),
    });

    expect(error).toBe("Thunderclap is aimed at the enemy front row");
  });

  it("given foes in the front and middle rows, when Thunderclap hits the front row, then each front foe is hurt and loses a quarter of its gauge", () => {
    const state = stormcallerTurn([
      place(foe("a"), "enemy", 1, 0),
      place(foe("b"), "enemy", 3, 0),
      place(foe("middle"), "enemy", 2, 1),
    ]);

    const after = act(state, {
      type: "skill",
      skillId: thunderclap.id,
      cell: enemyCell(1, 0),
    }).state;

    const gaugeLost = (id: string) =>
      unit(state, id).gauge - unit(after, id).gauge;
    expect(lost(state, after, "enemy-1-0")).toBeGreaterThan(0);
    expect(lost(state, after, "enemy-3-0")).toBeGreaterThan(0);
    expect(gaugeLost("enemy-1-0")).toBe(GAUGE_FULL / 4);
    expect(gaugeLost("enemy-3-0")).toBe(GAUGE_FULL / 4);
    expect(lost(state, after, "enemy-2-1")).toBe(0);
    expect(gaugeLost("enemy-2-1")).toBe(0);
  });
});
