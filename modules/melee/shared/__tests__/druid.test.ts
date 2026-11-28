import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { canUseNow } from "@jforge/battle/engine/skillAim.ts";
import { knockOutIfDown } from "@jforge/battle/engine/damage.ts";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
import type {
  BattleState,
  Cell,
  CombatantDef,
  Placement,
  Skill,
  Weapon,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const skill = (id: string): Skill =>
  catalogue().skills.find((s) => s.id === id)!;
const rejuvenation = skill("rejuvenation");
const thorns = skill("thorns");
const barkskin = skill("barkskin");
const bearForm = skill("bear-form");

/** A fast Druid with its skills and plenty of MP. */
const druid: CombatantDef = {
  ...def("druid", {
    maxHp: 100,
    maxMp: 100,
    attack: 10,
    magic: 20,
    defence: 10,
    speed: 50,
  }),
  skills: [rejuvenation, thorns, barkskin, bearForm],
};

/** A slow, sturdy foe that won't act first. */
const foe = (id: string) => def(id, { maxHp: 1_000, speed: 1, attack: 0 });

/** The Druid in the middle row of column 2, its turn ready. */
function druidTurn(others: Placement[]): BattleState {
  return advance(
    createBattle({ placements: [place(druid, "player", 2, 1), ...others] }, 4),
  ).state;
}

const DRUID = "player-2-1";
const SELF: Cell = { side: "player", col: 2, row: 1 };
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const cast = (s: BattleState, used: Skill, cell: Cell = SELF) =>
  act(s, { type: "skill", skillId: used.id, cell }).state;

/** The Druid shifted, its next turn ready. */
function shifted(): BattleState {
  return advance(cast(druidTurn([place(foe("a"), "enemy", 2, 0)]), bearForm))
    .state;
}

describe("Bear Form", () => {
  it("given the Druid, when it takes Bear Form, then its max HP, attack and defence rise, it heals by the HP gained and it fights with claws", () => {
    const state = druidTurn([place(foe("a"), "enemy", 2, 0)]);

    const after = cast(state, bearForm);

    const bear = unit(after, DRUID);
    expect(bear.base.maxHp).toBe(150);
    expect(bear.hp).toBe(150);
    expect(effectiveStat(bear, "attack")).toBe(16);
    expect(effectiveStat(bear, "defence")).toBe(15);
    expect(bear.weapon.kind).toBe("melee");
    expect(bear.mp).toBe(100 - bearForm.mpCost);
  });

  it("given the Druid, when it takes Bear Form, then it costs only half a turn", () => {
    const state = druidTurn([place(foe("a"), "enemy", 2, 0)]);

    const after = cast(state, bearForm);

    expect(unit(after, DRUID).gauge).toBeGreaterThan(0);
  });

  it("given the Druid as a Bear, when it tries another skill, then it may not", () => {
    const state = shifted();
    const bear = unit(state, DRUID);

    const problem = validateCommand(state, bear, {
      type: "skill",
      skillId: barkskin.id,
      cell: SELF,
    });

    expect(problem).toMatch(/can't use skills/);
    expect(canUseNow(bear, barkskin)).toBe(false);
    expect(canUseNow(bear, bearForm)).toBe(true);
  });

  it("given the Druid as a Bear, when it uses Bear Form again, then it changes back for free and loses the HP it gained", () => {
    const state = shifted();
    const mp = unit(state, DRUID).mp;

    const after = cast(state, bearForm);

    const back = unit(after, DRUID);
    expect(back.shifted).toBeUndefined();
    expect(back.base.maxHp).toBe(100);
    expect(back.hp).toBe(100);
    expect(back.weapon.kind).toBe("ranged");
    expect(back.mp).toBe(mp);
  });

  it("given a badly hurt Bear, when it changes back, then it keeps 1 HP", () => {
    const state = shifted();
    unit(state, DRUID).hp = 30;

    const after = cast(state, bearForm);

    expect(unit(after, DRUID).hp).toBe(1);
  });

  it("given a Bear, when it is knocked out, then it is the Druid again", () => {
    const state = shifted();
    const bear = unit(state, DRUID);
    bear.hp = 0;

    knockOutIfDown(state, bear, []);

    expect(bear.shifted).toBeUndefined();
    expect(bear.base.maxHp).toBe(100);
    expect(bear.weapon.kind).toBe("ranged");
  });
});

describe("the Druid's blessings", () => {
  it("given an ally, when the Druid casts Rejuvenation on it, then it heals over 8 ticks", () => {
    const state = druidTurn([
      place(foe("ally"), "player", 2, 0),
      place(foe("a"), "enemy", 2, 0),
    ]);

    const after = cast(state, rejuvenation, { side: "player", col: 2, row: 0 });

    expect(unit(after, "player-2-0").statuses).toContainEqual(
      expect.objectContaining({
        id: "rejuvenation",
        effect: "heal",
        ticksLeft: 8,
      }),
    );
  });

  it("given an ally with Thorns, when a melee foe hits it, then the foe takes pierce damage and the ally's defence is unchanged", () => {
    const sword: Weapon = {
      id: "sword",
      name: "Sword",
      columns: 1,
      depth: 1,
      damageType: "slash",
      kind: "melee",
    };
    const brute = def("brute", { maxHp: 1_000, attack: 20, speed: 40 }, sword);
    const state = druidTurn([
      place(foe("ally"), "player", 2, 0),
      place(brute, "enemy", 2, 0),
    ]);
    const before = effectiveStat(unit(state, "player-2-0"), "defence");

    const thorny = cast(state, thorns, { side: "player", col: 2, row: 0 });
    expect(effectiveStat(unit(thorny, "player-2-0"), "defence")).toBe(before);
    let s = thorny;
    for (let i = 0; i < 20 && unit(s, "enemy-2-0").hp === 1_000; i++) {
      s = advance(s).state;
      if (s.phase.kind === "awaitingCommand")
        s = act(s, { type: "wait" }).state;
    }

    expect(unit(s, "enemy-2-0").hp).toBeLessThan(1_000);
  });

  it("given an ally, when the Druid casts Barkskin on it, then its defence is x1.3", () => {
    const state = druidTurn([
      place(foe("ally"), "player", 2, 0),
      place(foe("a"), "enemy", 2, 0),
    ]);
    const before = effectiveStat(unit(state, "player-2-0"), "defence");

    const after = cast(state, barkskin, { side: "player", col: 2, row: 0 });

    expect(effectiveStat(unit(after, "player-2-0"), "defence")).toBeCloseTo(
      before * 1.3,
    );
  });
});
