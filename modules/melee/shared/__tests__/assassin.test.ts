import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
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
const garrote = skill("garrote");
const bleedOut = skill("bleed-out");
const assassinate = skill("assassinate");
const dualStrike = skill("dual-strike");
const daggers = library.archetypes.find(
  (a) => a.id === "class-assassin",
)!.weapon;

/** A fast Assassin with its skills and plenty of MP. */
const assassin: CombatantDef = {
  ...def(
    "assassin",
    { maxHp: 200, maxMp: 100, attack: 30, speed: 50 },
    daggers,
  ),
  skills: [garrote, bleedOut, assassinate, dualStrike],
};

/** A slow, harmless unit. */
const dummy = (id: string, maxHp = 1_000) =>
  def(id, { maxHp, speed: 1, attack: 0, defence: 10 });

/**
 * The Assassin in the front row of column 2, its turn ready, with a far
 * foe in the enemy back corner so the battle can start.
 */
function assassinTurn(others: Placement[]): BattleState {
  const far = place(dummy("far"), "enemy", 4, 2);
  return advance(
    createBattle(
      { placements: [place(assassin, "player", 2, 0), far, ...others] },
      4,
    ),
  ).state;
}

const ASSASSIN = "player-2-0";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});
const garroteOn = (s: BattleState, id: string) =>
  unit(s, id).statuses.find((st) => st.id === "garroted");

describe("Garrote", () => {
  it.each([
    [100, 4],
    [1_000, 15],
  ])(
    "given a foe with %i max HP, when the Assassin garrotes it, then it bleeds %i a tick",
    (maxHp, perTick) => {
      const state = assassinTurn([place(dummy("foe", maxHp), "enemy", 2, 0)]);

      const after = act(state, {
        type: "skill",
        skillId: garrote.id,
        cell: enemyCell(2, 0),
      }).state;

      expect(garroteOn(after, "enemy-2-0")?.amount).toBe(perTick);
    },
  );

  it("given a foe, when the Assassin garrotes it, then it is silenced", () => {
    const state = assassinTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: garrote.id,
      cell: enemyCell(2, 0),
    }).state;

    const ids = unit(after, "enemy-2-0").statuses.map((s) => s.id);
    expect(ids).toContain("silenced");
  });
});

describe("Bleed Out", () => {
  /** The Assassin's turn with a foe already garroted for 10 a tick, 4 left. */
  function garrotedTurn(typed = true): BattleState {
    const state = structuredClone(
      assassinTurn([place(dummy("foe"), "enemy", 2, 0)]),
    );
    unit(state, "enemy-2-0").statuses.push({
      id: "garroted",
      name: "Garrote",
      effect: "damage",
      ...(typed ? { damageType: "slash" as const } : {}),
      harmful: true,
      amount: 10,
      interval: 60,
      nextTickAt: state.time + 60,
      ticksLeft: 4,
      sourceId: ASSASSIN,
    });
    return state;
  }

  it("given a garroted foe, when the Assassin bleeds it out, then the Garrote ends and deals its ticks left at once at x1.5", () => {
    const state = garrotedTurn();

    const { state: after, events } = act(state, {
      type: "skill",
      skillId: bleedOut.id,
      cell: enemyCell(2, 0),
    });

    const burst = events.find(
      (e) => e.type === "statusTick" && e.statusId === "garroted",
    );
    expect(burst).toMatchObject({ amount: 60 });
    expect(garroteOn(after, "enemy-2-0")).toBeUndefined();
  });

  it("given a Garrote with no damage type, when the Assassin bleeds it out, then it bleeds as a slash", () => {
    const state = garrotedTurn(false);

    const { events } = act(state, {
      type: "skill",
      skillId: bleedOut.id,
      cell: enemyCell(2, 0),
    });

    const burst = events.find(
      (e) => e.type === "statusTick" && e.statusId === "garroted",
    );
    expect(burst).toMatchObject({ amount: 60, damageType: "slash" });
  });

  it("given a garroted foe behind a shield, when the Assassin bleeds it out, then the shield soaks what it can", () => {
    const state = garrotedTurn();
    unit(state, "enemy-2-0").statuses.push({
      id: "aegis",
      name: "Aegis",
      effect: "shield",
      harmful: false,
      amount: 25,
      interval: 600,
      nextTickAt: state.time + 600,
      ticksLeft: 1,
      sourceId: "enemy-2-0",
    });

    const { events } = act(state, {
      type: "skill",
      skillId: bleedOut.id,
      cell: enemyCell(2, 0),
    });

    const burst = events.find(
      (e) => e.type === "statusTick" && e.statusId === "garroted",
    );
    // Bleed Out's own blow takes the shield first; the burst meets the rest.
    const { amount, absorbed } = burst as { amount: number; absorbed: number };
    expect(absorbed).toBeGreaterThan(0);
    expect(amount + absorbed).toBe(60);
  });

  it("given a garroted foe and one without, when the AI weighs Bleed Out, then the garroted one is worth more", () => {
    const state = garrotedTurn();
    const plain = structuredClone(state);
    unit(plain, "enemy-2-0").statuses = [];

    const garroted = skillValue(
      state,
      unit(state, ASSASSIN),
      bleedOut,
      enemyCell(2, 0),
    );
    const without = skillValue(
      plain,
      unit(plain, ASSASSIN),
      bleedOut,
      enemyCell(2, 0),
    );

    expect(garroted).toBeGreaterThan(without);
  });
});

describe("Assassinate", () => {
  it("given a foe behind cover, when the Assassin assassinates it below 30% HP, then it blinks past cover and hits about three times as hard", () => {
    const lostBy = (hp: number) => {
      const state = structuredClone(
        assassinTurn([
          place(dummy("cover"), "enemy", 2, 0),
          place(dummy("foe"), "enemy", 2, 2),
        ]),
      );
      unit(state, "enemy-2-2").hp = hp;
      const after = act(state, {
        type: "skill",
        skillId: assassinate.id,
        cell: enemyCell(2, 2),
      }).state;
      return hp - unit(after, "enemy-2-2").hp;
    };

    const healthy = lostBy(1_000);
    const wounded = lostBy(200);

    expect(healthy).toBeGreaterThan(0);
    expect(wounded).toBeGreaterThan(healthy * 2.4);
  });
});

describe("Dual Strike", () => {
  it("given a foe, when the Assassin strikes with both hands, then it is hit twice", () => {
    const state = assassinTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const { events } = act(state, {
      type: "skill",
      skillId: dualStrike.id,
      cell: enemyCell(2, 0),
    });

    const hits = events.filter(
      (e) => e.type === "damage" && e.unitId === "enemy-2-0",
    );
    expect(hits).toHaveLength(2);
  });
});
