import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { skillVictims } from "@jforge/battle/engine/skillAim.ts";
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
const raiseSkeleton = skill("raise-skeleton");
const wither = skill("wither");
const soulHarvest = skill("soul-harvest");

/** A fast Necromancer with its skills and plenty of MP. */
const necromancer: CombatantDef = {
  ...def("necromancer", { maxHp: 200, maxMp: 100, magic: 30, speed: 50 }),
  skills: [raiseSkeleton, wither, soulHarvest],
};

/** A slow, sturdy foe that won't act first. */
const foe = (id: string) => def(id, { maxHp: 1_000, speed: 1, attack: 0 });

/** The Necromancer in the back row of column 2, its turn ready. */
function necromancerTurn(others: Placement[]): BattleState {
  return advance(
    createBattle(
      { placements: [place(necromancer, "player", 2, 2), ...others] },
      4,
    ),
  ).state;
}

const NECROMANCER = "player-2-2";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});

describe("Raise Skeleton", () => {
  it("given the Necromancer, when it raises its Skeleton, then a Skeleton with the undead weaknesses stands in the aimed cell", () => {
    const state = necromancerTurn([place(foe("a"), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: raiseSkeleton.id,
      cell: { side: "player", col: 2, row: 0 },
    }).state;

    const skeleton = after.units.find((u) => u.defId === "skeleton");
    expect(skeleton?.position).toEqual({ col: 2, row: 0 });
    expect(skeleton?.resistances).toMatchObject({ holy: 2, poison: 0 });
  });
});

describe("Wither", () => {
  it("given a foe behind another, when the Necromancer withers it, then it may, cover or not", () => {
    const state = necromancerTurn([
      place(foe("front"), "enemy", 3, 0),
      place(foe("back"), "enemy", 3, 2),
    ]);

    const problem = validateCommand(state, unit(state, NECROMANCER), {
      type: "skill",
      skillId: wither.id,
      cell: enemyCell(3, 2),
    });

    expect(problem).toBeNull();
  });

  it("given a foe, when the Necromancer withers it, then it carries shadow damage over time", () => {
    const state = necromancerTurn([place(foe("a"), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: wither.id,
      cell: enemyCell(2, 0),
    }).state;

    expect(unit(after, "enemy-2-0").statuses).toContainEqual(
      expect.objectContaining({ id: "withered", damageType: "shadow" }),
    );
  });
});

describe("Soul Harvest", () => {
  it("given foes in a plus and one outside it, when the Necromancer aims at the centre, then it hits the plus and nobody else", () => {
    const state = necromancerTurn([
      place(foe("centre"), "enemy", 2, 1),
      place(foe("left"), "enemy", 1, 1),
      place(foe("front"), "enemy", 2, 0),
      place(foe("corner"), "enemy", 1, 0),
    ]);

    const victims = skillVictims(
      state,
      unit(state, NECROMANCER),
      soulHarvest,
      enemyCell(2, 1),
    );

    expect(victims.map((v) => v.id).sort()).toEqual([
      "enemy-1-1",
      "enemy-2-0",
      "enemy-2-1",
    ]);
  });

  it("given a hurt Necromancer and three foes in a plus, when it harvests them, then it heals by about a quarter of all the damage dealt", () => {
    const state = necromancerTurn([
      place(foe("centre"), "enemy", 2, 1),
      place(foe("left"), "enemy", 1, 1),
      place(foe("front"), "enemy", 2, 0),
    ]);
    unit(state, NECROMANCER).hp = 50;

    const after = act(state, {
      type: "skill",
      skillId: soulHarvest.id,
      cell: enemyCell(2, 1),
    }).state;

    const dealt = ["enemy-2-1", "enemy-1-1", "enemy-2-0"]
      .map((id) => 1_000 - unit(after, id).hp)
      .reduce((a, b) => a + b, 0);
    const healed = unit(after, NECROMANCER).hp - 50;
    expect(dealt).toBeGreaterThan(0);
    // Each victim's drain is rounded down on its own.
    expect(healed).toBeGreaterThanOrEqual(Math.floor(dealt * 0.25) - 2);
    expect(healed).toBeLessThanOrEqual(Math.floor(dealt * 0.25));
  });
});
