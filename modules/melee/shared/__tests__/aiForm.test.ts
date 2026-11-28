import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { createBattle } from "@jforge/battle/engine/battle.ts";
import { chooseCommand } from "@jforge/battle/engine/ai.ts";
import { bestMove } from "@jforge/battle/engine/aiMove.ts";
import { frontmostAt } from "@jforge/battle/engine/front.ts";
import { shapeshift } from "@jforge/battle/engine/shapeshift.ts";
import type {
  BattleState,
  CombatantDef,
  Placement,
  Skill,
  Unit,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const catalogueSkill = (id: string): Skill =>
  catalogue().skills.find((s) => s.id === id)!;
const bearForm = catalogueSkill("bear-form");
const barkskin = catalogueSkill("barkskin");

/** An AI Druid with Bear Form and a spell, and plenty of MP. */
const druid: CombatantDef = {
  ...def("druid", { maxHp: 100, maxMp: 100, magic: 20 }),
  skills: [barkskin, bearForm],
};
/** A player foe in reach of any front row. */
const foe = def("foe", { maxHp: 1_000, attack: 0 });
const ally = (id: string) => def(id, { maxHp: 100 });

/** The AI Druid at `col`, `row` on the enemy side, with `others`. */
function battle(col: number, row: number, others: Placement[]): BattleState {
  return createBattle(
    {
      placements: [
        place(druid, "enemy", col, row),
        place(foe, "player", 2, 0),
        ...others,
      ],
    },
    4,
  );
}

const druidIn = (s: BattleState, col: number, row: number) =>
  s.units.find((u) => u.id === `enemy-${col}-${row}`)!;

function asBear(unit: Unit): void {
  if (bearForm.effect.type !== "shapeshift") throw new Error("not a form");
  shapeshift(unit, bearForm, bearForm.effect.form, []);
}

describe("an AI Druid and Bear Form", () => {
  it("given an AI Druid in the front row, when it chooses, then it takes Bear Form", () => {
    const state = battle(2, 0, []);

    const command = chooseCommand(state, druidIn(state, 2, 0));

    expect(command).toEqual({
      type: "skill",
      skillId: bearForm.id,
      cell: { side: "enemy", col: 2, row: 0 },
    });
  });

  it("given an AI Druid behind an ally, when it chooses, then it doesn't shift", () => {
    const state = battle(2, 1, [place(ally("guard"), "enemy", 2, 0)]);

    const command = chooseCommand(state, druidIn(state, 2, 1));

    expect(command).not.toMatchObject({ skillId: bearForm.id });
  });

  it("given an AI Druid whose ally in front has fallen, when it chooses, then it takes Bear Form", () => {
    const state = battle(2, 1, [place(ally("guard"), "enemy", 2, 0)]);
    druidIn(state, 2, 0).hp = 0;

    const command = chooseCommand(state, druidIn(state, 2, 1));

    expect(command).toMatchObject({ type: "skill", skillId: bearForm.id });
  });

  it("given a Bear covered by an ally with a free cell beside it in an empty column, when it chooses, then it steps there", () => {
    const state = battle(2, 1, [
      place(ally("guard"), "enemy", 2, 0),
      place(ally("left"), "enemy", 1, 1),
    ]);
    const bear = druidIn(state, 2, 1);
    asBear(bear);

    const command = chooseCommand(state, bear);

    expect(command).toEqual({ type: "move", to: { col: 3, row: 1 } });
  });

  it("given a Bear covered by an ally with no free cell in front anywhere beside it, when it chooses, then it changes back", () => {
    const state = battle(2, 1, [
      place(ally("guard"), "enemy", 2, 0),
      place(ally("left"), "enemy", 1, 1),
      place(ally("right"), "enemy", 3, 1),
    ]);
    const bear = druidIn(state, 2, 1);
    asBear(bear);

    const command = chooseCommand(state, bear);

    expect(command).toMatchObject({ type: "skill", skillId: bearForm.id });
  });

  it("given a frontmost Bear, when its best move is looked for, then it never steps behind an ally", () => {
    const state = battle(2, 1, [place(ally("guard"), "enemy", 1, 0)]);
    const bear = druidIn(state, 2, 1);
    asBear(bear);

    const move = bestMove(state, bear);

    const to = move?.command.type === "move" ? move.command.to : null;
    expect(to === null || frontmostAt(state, bear, to)).toBe(true);
  });
});

describe("frontmostAt", () => {
  it("given a unit behind a fallen ally, when it is asked, then it is frontmost", () => {
    const state = battle(2, 1, [place(ally("guard"), "enemy", 2, 0)]);
    druidIn(state, 2, 0).hp = 0;

    const front = frontmostAt(state, druidIn(state, 2, 1));

    expect(front).toBe(true);
  });

  it("given a unit behind a living ally, when it is asked about the next column, then it is frontmost there", () => {
    const state = battle(2, 1, [place(ally("guard"), "enemy", 2, 0)]);
    const unit = druidIn(state, 2, 1);

    const here = frontmostAt(state, unit);
    const beside = frontmostAt(state, unit, { col: 3, row: 1 });

    expect(here).toBe(false);
    expect(beside).toBe(true);
  });
});
