import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { resistance } from "@jforge/battle/engine/damage.ts";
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
const ward = skill("ward");
const atonement = skill("atonement");
const prayer = skill("prayer");
const rebirth = skill("rebirth");

/** A fast Cleric with its skills and plenty of MP. */
const cleric: CombatantDef = {
  ...def("cleric", { maxHp: 200, maxMp: 100, magic: 30, speed: 50 }),
  skills: [ward, atonement, prayer, rebirth],
};

/** A slow, harmless unit with plenty of HP. */
const dummy = (id: string) => def(id, { maxHp: 1_000, speed: 1, attack: 0 });

/**
 * The Cleric in the back row of column 2, its turn ready, with a far foe
 * in the enemy back corner so the battle can start.
 */
function clericTurn(others: Placement[]): BattleState {
  const far = place(dummy("far"), "enemy", 4, 2);
  return advance(
    createBattle(
      { placements: [place(cleric, "player", 2, 2), far, ...others] },
      4,
    ),
  ).state;
}

const CLERIC = "player-2-2";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const playerCell = (col: number, row: number): Cell => ({
  side: "player",
  col,
  row,
});

/** `state` with each listed unit's HP set, for wounds and knockouts. */
function withHp(state: BattleState, hp: Record<string, number>): BattleState {
  const next = structuredClone(state);
  for (const [id, value] of Object.entries(hp)) unit(next, id).hp = value;
  return next;
}

describe("Ward", () => {
  it("given an ally, when the Cleric wards it, then it takes x0.4 damage of every type", () => {
    const state = clericTurn([place(dummy("ally"), "player", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: ward.id,
      cell: playerCell(2, 0),
    }).state;

    const ally = unit(after, "player-2-0");
    expect(resistance(ally, "slash")).toBeCloseTo(0.4);
    expect(resistance(ally, "fire")).toBeCloseTo(0.4);
    expect(resistance(ally, "shadow")).toBeCloseTo(0.4);
  });
});

describe("Atonement", () => {
  it("given a wounded Cleric, when it casts Atonement, then it heals by all the damage dealt", () => {
    const state = withHp(clericTurn([place(dummy("foe"), "enemy", 2, 0)]), {
      [CLERIC]: 50,
    });

    const after = act(state, {
      type: "skill",
      skillId: atonement.id,
      cell: { side: "enemy", col: 2, row: 0 },
    }).state;

    const dealt = unit(state, "enemy-2-0").hp - unit(after, "enemy-2-0").hp;
    const healed = unit(after, CLERIC).hp - unit(state, CLERIC).hp;
    expect(dealt).toBeGreaterThan(0);
    expect(healed).toBe(dealt);
  });

  it("given a wounded Cleric, when the AI weighs Atonement, then the heal makes it worth more than the same bolt without it", () => {
    const state = withHp(clericTurn([place(dummy("foe"), "enemy", 2, 0)]), {
      [CLERIC]: 50,
    });
    const caster = unit(state, CLERIC);
    const cell = { side: "enemy", col: 2, row: 0 } as const;
    const plain: Skill = {
      ...atonement,
      effect: { ...atonement.effect, drain: undefined } as Skill["effect"],
    };

    const withHeal = skillValue(state, caster, atonement, cell);
    const without = skillValue(state, caster, plain, cell);

    expect(withHeal).toBeGreaterThan(without);
  });
});

describe("Prayer", () => {
  it("given wounded allies around one, when Prayer is aimed at it, then all eight cells around it are healed and the one beyond is not", () => {
    const state = withHp(
      clericTurn([
        place(dummy("centre"), "player", 1, 1),
        place(dummy("corner"), "player", 0, 0),
        place(dummy("beyond"), "player", 3, 1),
      ]),
      { "player-1-1": 500, "player-0-0": 500, "player-3-1": 500 },
    );

    const after = act(state, {
      type: "skill",
      skillId: prayer.id,
      cell: playerCell(1, 1),
    }).state;

    expect(unit(after, "player-1-1").hp).toBeGreaterThan(500);
    expect(unit(after, "player-0-0").hp).toBeGreaterThan(500);
    expect(unit(after, "player-3-1").hp).toBe(500);
  });
});

describe("Rebirth", () => {
  it("given a fallen ally, when the Cleric casts Rebirth, then it stands at once with twice the Cleric's magic in HP", () => {
    const state = withHp(clericTurn([place(dummy("fallen"), "player", 2, 0)]), {
      "player-2-0": 0,
    });

    const after = act(state, {
      type: "skill",
      skillId: rebirth.id,
      cell: playerCell(2, 0),
    }).state;

    expect(unit(after, "player-2-0").hp).toBe(60);
  });
});
