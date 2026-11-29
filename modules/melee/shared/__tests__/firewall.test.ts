import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { bestMove } from "@jforge/battle/engine/aiMove.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { layGround, runGroundTicks } from "@jforge/battle/engine/ground.ts";
import { applyStatus } from "@jforge/battle/engine/status.ts";
import type {
  BattleEvent,
  BattleState,
  Cell,
  CombatantDef,
  Ground,
  Placement,
  Skill,
  SkillEffect,
  StatusDef,
} from "@jforge/battle/engine/types.ts";
import { sword } from "../content";
import { def, place } from "./helpers";

const library = catalogue();
const skill = (id: string): Skill => library.skills.find((s) => s.id === id)!;
const firewall = skill("firewall");
const wall = firewall.effect as Extract<SkillEffect, { type: "ground" }>;
const stealth = (
  skill("vanish").effect as { type: "status"; status: StatusDef }
).status;

/** A fast Elementalist with Firewall, plenty of MP and 20 magic: 6 a tick. */
const caster: CombatantDef = {
  ...def("caster", { maxHp: 1_000, maxMp: 100, magic: 20, speed: 50 }),
  skills: [firewall],
};

/** A slow, harmless unit. */
const dummy = (id: string) => def(id, { maxHp: 1_000, speed: 1, attack: 0 });

const CASTER = "player-2-2";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const front = (col: number): Cell => ({ side: "enemy", col, row: 0 });
const back = (col: number): Cell => ({ side: "enemy", col, row: 2 });

/** The caster at player (2, 2) against `others`, not yet acting. */
function battle(others: Placement[]): BattleState {
  return createBattle(
    { placements: [place(caster, "player", 2, 2), ...others] },
    4,
  );
}

/** Lays the caster's Firewall on `cell`'s row right now. */
function lay(state: BattleState, cell: Cell): BattleEvent[] {
  const events: BattleEvent[] = [];
  layGround(state, unit(state, CASTER), firewall.id, wall, cell, events);
  return events;
}

/** Moves time to the wall's next tick and runs it. */
function tick(state: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  state.time = state.grounds[0]!.nextTickAt;
  runGroundTicks(state, events);
  return events;
}

describe("Firewall", () => {
  it("given an Elementalist's turn, when it casts Firewall on an empty enemy cell, then that row burns for 6 a tick, for 10 MP", () => {
    const ready = advance(battle([place(dummy("foe"), "enemy", 1, 0)])).state;

    const after = act(ready, {
      type: "skill",
      skillId: firewall.id,
      cell: front(3),
    }).state;

    expect(after.grounds).toMatchObject([
      { id: "firewall", side: "enemy", row: 0, amount: 6, ticksLeft: 5 },
    ]);
    expect(unit(after, CASTER).mp).toBe(90);
  });

  it("given an Elementalist, when it aims Firewall at its own side, then it can't", () => {
    const ready = advance(battle([place(dummy("foe"), "enemy", 1, 0)])).state;

    const ownSide = () =>
      act(ready, {
        type: "skill",
        skillId: firewall.id,
        cell: { side: "player", col: 1, row: 0 },
      });

    expect(ownSide).toThrow("Firewall goes on the enemy side");
  });

  it("given a wall on the enemy front row, when it ticks, then everyone there burns, boulders and hidden units too, and no one else", () => {
    const state = battle([
      place(dummy("foe"), "enemy", 1, 0),
      place({ ...dummy("rock"), obstacle: true }, "enemy", 2, 0),
      place(dummy("sneak"), "enemy", 3, 0),
      place(dummy("behind"), "enemy", 1, 1),
    ]);
    const sneak = unit(state, "enemy-3-0");
    applyStatus(state, sneak, sneak, stealth, []);
    lay(state, front(1));

    tick(state);

    expect(unit(state, "enemy-1-0").hp).toBe(994);
    expect(unit(state, "enemy-2-0").hp).toBe(994);
    expect(unit(state, "enemy-3-0").hp).toBe(994);
    expect(unit(state, "enemy-1-1").hp).toBe(1_000);
  });

  it("given a wall, when a foe steps in and another steps out before it ticks, then only the one standing there burns", () => {
    const state = battle([
      place(dummy("leaver"), "enemy", 1, 0),
      place(dummy("comer"), "enemy", 1, 1),
    ]);
    lay(state, front(1));
    unit(state, "enemy-1-0").position = { col: 1, row: 1 };
    unit(state, "enemy-1-1").position = { col: 3, row: 0 };

    tick(state);

    expect(unit(state, "enemy-1-0").hp).toBe(1_000);
    expect(unit(state, "enemy-1-1").hp).toBe(994);
  });

  it("given a burning wall, when the caster casts it again on another row, then the first one is put out", () => {
    const state = battle([place(dummy("foe"), "enemy", 1, 0)]);
    lay(state, front(1));

    const events = lay(state, back(1));

    expect(state.grounds).toMatchObject([{ row: 2 }]);
    expect(events.map((e) => e.type)).toEqual(["groundExpired", "groundLaid"]);
  });

  it("given a wall whose caster is knocked out, when it ticks, then it still burns", () => {
    const state = battle([place(dummy("foe"), "enemy", 1, 0)]);
    lay(state, front(1));
    unit(state, CASTER).hp = 0;

    tick(state);

    expect(unit(state, "enemy-1-0").hp).toBe(994);
  });

  it("given a wall, when it has ticked five times, then it dies down", () => {
    const state = battle([place(dummy("foe"), "enemy", 1, 0)]);
    lay(state, front(1));
    for (let i = 0; i < 4; i++) tick(state);

    const events = tick(state);

    expect(unit(state, "enemy-1-0").hp).toBe(970);
    expect(state.grounds).toEqual([]);
    expect(events.at(-1)).toMatchObject({ type: "groundExpired" });
  });

  it("given a wall, when the battle runs on, then its ticks come on time with no turn needed", () => {
    const slow = battle([place(dummy("foe"), "enemy", 1, 0)]);
    unit(slow, CASTER).base.speed = 1;
    lay(slow, front(1));

    const after = advance(slow).state;

    expect(unit(after, "enemy-1-0").hp).toBe(970);
  });
});

/** A melee foe in the burning front row, hitting a frail hero for a lot. */
function bruteInFire(amount: number): BattleState {
  const state = createBattle(
    {
      placements: [
        place(def("hero", { attack: 0 }), "player", 2, 0),
        place(def("brute", { attack: 30 }, sword), "enemy", 2, 0),
      ],
    },
    1,
  );
  const ground: Ground = {
    id: "firewall",
    name: "Firewall",
    casterId: "player-2-0",
    side: "enemy",
    row: 0,
    damageType: "fire",
    amount,
    interval: 50,
    nextTickAt: 50,
    ticksLeft: 5,
  };
  state.grounds.push(ground);
  return state;
}

describe("Firewall and the AI", () => {
  it("given a brute whose blows outweigh a weak fire under it, when it picks a move, then it stays to fight", () => {
    const state = bruteInFire(1);

    const move = bestMove(state, unit(state, "enemy-2-0"));

    expect(move).toBeNull();
  });

  it("given a brute in a fire that would burn more than its blows are worth, when it picks a move, then it steps out of the row", () => {
    const state = bruteInFire(30);

    const move = bestMove(state, unit(state, "enemy-2-0"));

    expect(move?.command).toMatchObject({ type: "move", to: { row: 1 } });
  });

  it("given three foes in one row and one in another, when the Elementalist weighs Firewall, then the crowded row is worth more", () => {
    const state = battle([
      place(dummy("a"), "enemy", 1, 0),
      place(dummy("b"), "enemy", 2, 0),
      place(dummy("c"), "enemy", 3, 0),
      place(dummy("d"), "enemy", 2, 2),
    ]);
    const me = unit(state, CASTER);

    const crowded = skillValue(state, me, firewall, front(2));
    const lone = skillValue(state, me, firewall, back(2));

    expect(crowded).toBeGreaterThan(lone);
  });

  it("given its wall already burning a row, when the Elementalist weighs casting it there again, then it isn't worth it", () => {
    const state = battle([
      place(dummy("a"), "enemy", 1, 0),
      place(dummy("b"), "enemy", 2, 0),
    ]);
    const me = unit(state, CASTER);
    lay(state, front(1));

    const again = skillValue(state, me, firewall, front(2));

    expect(again).toBeLessThan(0);
  });
});
