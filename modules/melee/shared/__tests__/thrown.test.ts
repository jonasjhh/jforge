import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { validateSkill } from "@jforge/battle/engine/skillAim.ts";
import type {
  BattleState,
  CombatantDef,
  Placement,
  Skill,
} from "@jforge/battle/engine/types.ts";
import { daggers } from "../content";
import { def, place } from "./helpers";

const library = catalogue();
const knife = library.skills.find((s) => s.id === "throwing-knife")!;
const stab: Skill = {
  ...knife,
  id: "stab",
  effect: { type: "strike", power: 0.8 },
};

/** A fast Scout with daggers, both skills and plenty of MP. */
const scout: CombatantDef = {
  ...def("scout", { maxHp: 1_000, maxMp: 50, attack: 20, speed: 50 }, daggers),
  skills: [knife, stab],
};

/** A slow, harmless unit. */
const dummy = (id: string) =>
  def(id, { maxHp: 1_000, speed: 1, attack: 0, defence: 5 });

const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;

/** The Scout at player (0, `row`) against `others`, on its first turn. */
function ready(others: Placement[], row = 0): BattleState {
  return advance(
    createBattle(
      { placements: [place(scout, "player", 0, row), ...others] },
      4,
    ),
  ).state;
}

describe("Throwing Knife", () => {
  const foes = [
    place(dummy("near"), "enemy", 0, 0),
    place(dummy("far"), "enemy", 3, 0),
    place(dummy("covered"), "enemy", 3, 1),
  ];

  it("given a Scout with daggers and a foe three columns away, when it aims a throw and a plain strike there, then only the throw reaches", () => {
    const state = ready(foes);
    const scoutUnit = unit(state, "player-0-0");
    const far = { side: "enemy" as const, col: 3, row: 0 };

    const thrown = validateSkill(state, scoutUnit, knife, far);
    const struck = validateSkill(state, scoutUnit, stab, far);

    expect(thrown).toBeNull();
    expect(struck).toBe("Target is out of reach");
  });

  it("given a foe behind another, when the Scout throws at it, then it is out of reach", () => {
    const state = ready(foes);

    const why = validateSkill(state, unit(state, "player-0-0"), knife, {
      side: "enemy",
      col: 3,
      row: 1,
    });

    expect(why).toBe("Target is out of reach");
  });

  it("given the same throw from the front and the back row, when it lands, then both deal the same, as rows don't scale it", () => {
    const fromFront = ready(foes, 0);
    const fromBack = ready(foes, 2);
    const throwAt = (s: BattleState) =>
      act(s, {
        type: "skill",
        skillId: knife.id,
        cell: { side: "enemy", col: 3, row: 0 },
      }).state;

    const front = 1_000 - unit(throwAt(fromFront), "enemy-3-0").hp;
    const back = 1_000 - unit(throwAt(fromBack), "enemy-3-0").hp;

    expect(front).toBeGreaterThan(0);
    expect(back).toBe(front);
  });
});
