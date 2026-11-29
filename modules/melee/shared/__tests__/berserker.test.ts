import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { resistance } from "@jforge/battle/engine/damage.ts";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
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
const whirlwind = skill("whirlwind");
const sunder = skill("sunder");
const bloodlettingStrike = skill("bloodletting-strike");
const frenzy = skill("frenzy");

/** A fast Berserker with its skills and plenty of MP. */
const berserker: CombatantDef = {
  ...def("berserker", { maxHp: 200, maxMp: 100, attack: 30, speed: 50 }),
  skills: [whirlwind, sunder, bloodlettingStrike, frenzy],
};

/** A slow, harmless unit with plenty of HP. */
const dummy = (id: string) =>
  def(id, { maxHp: 1_000, speed: 1, attack: 0, defence: 10 });

/**
 * The Berserker in the front row of column 2, its turn ready, with a far
 * foe in the enemy back corner so the battle can start.
 */
function berserkerTurn(others: Placement[]): BattleState {
  const far = place(dummy("far"), "enemy", 4, 2);
  return advance(
    createBattle(
      { placements: [place(berserker, "player", 2, 0), far, ...others] },
      4,
    ),
  ).state;
}

const BERSERKER = "player-2-0";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});

describe("Whirlwind", () => {
  it("given foes across the enemy front row and one behind, when the Berserker whirls, then every front-row foe is hit and the one behind is not", () => {
    const state = berserkerTurn([
      place(dummy("left"), "enemy", 0, 0),
      place(dummy("middle"), "enemy", 2, 0),
      place(dummy("right"), "enemy", 4, 0),
      place(dummy("behind"), "enemy", 2, 1),
    ]);

    const after = act(state, {
      type: "skill",
      skillId: whirlwind.id,
      cell: enemyCell(2, 0),
    }).state;

    for (const id of ["enemy-0-0", "enemy-2-0", "enemy-4-0"]) {
      expect(unit(after, id).hp).toBeLessThan(1_000);
    }
    expect(unit(after, "enemy-2-1").hp).toBe(1_000);
  });
});

describe("Sunder", () => {
  it("given a foe, when the Berserker sunders it, then its defence is x0.7", () => {
    const state = berserkerTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: sunder.id,
      cell: enemyCell(2, 0),
    }).state;

    expect(effectiveStat(unit(after, "enemy-2-0"), "defence")).toBeCloseTo(7);
  });

  it("given a foe, when the AI weighs Sunder, then the lowered defence makes it worth more than the same chop without it", () => {
    const state = berserkerTurn([place(dummy("foe"), "enemy", 2, 0)]);
    const striker = unit(state, BERSERKER);
    const plain: Skill = {
      ...sunder,
      effect: { type: "strike", power: 1 },
    };

    const withSunder = skillValue(state, striker, sunder, enemyCell(2, 0));
    const without = skillValue(state, striker, plain, enemyCell(2, 0));

    expect(withSunder).toBeGreaterThan(without);
  });
});

describe("Bloodletting Strike", () => {
  it("given a wounded Berserker, when it chops a foe, then it heals by 30% of the damage and the foe bleeds", () => {
    const wounded = structuredClone(
      berserkerTurn([place(dummy("foe"), "enemy", 2, 0)]),
    );
    unit(wounded, BERSERKER).hp = 50;

    const after = act(wounded, {
      type: "skill",
      skillId: bloodlettingStrike.id,
      cell: enemyCell(2, 0),
    }).state;

    const lost = 1_000 - unit(after, "enemy-2-0").hp;
    expect(unit(after, BERSERKER).hp - 50).toBeCloseTo(lost * 0.3, -0.5);
    expect(unit(after, "enemy-2-0").statuses.map((s) => s.id)).toContain(
      "bleeding",
    );
  });
});

describe("Frenzy", () => {
  it("given a Berserker, when it flies into a frenzy, then it moves at x1.5 speed and takes x1.25 damage", () => {
    const state = berserkerTurn([]);

    const after = act(state, {
      type: "skill",
      skillId: frenzy.id,
      cell: { side: "player", col: 2, row: 0 },
    }).state;

    const raging = unit(after, BERSERKER);
    expect(effectiveStat(raging, "speed")).toBeCloseTo(75);
    expect(resistance(raging, "slash")).toBeCloseTo(1.25);
  });
});
