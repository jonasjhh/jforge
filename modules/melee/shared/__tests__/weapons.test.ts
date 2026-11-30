import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { reachableTargets } from "@jforge/battle/engine/reach.ts";
import type {
  BattleEvent,
  CombatantDef,
  Placement,
} from "@jforge/battle/engine/types.ts";
import { crossbow, fists, halberd, staff } from "../content";
import { def, place } from "./helpers";

/** One basic attack on `targetId` once the first unit to act is ready. */
function attack(placements: Placement[], targetId = "enemy-0-0") {
  const waiting = advance(createBattle({ placements }, 3)).state;
  return act(waiting, { type: "attack", targetId }).events;
}

const hits = (events: BattleEvent[]) =>
  events.filter(
    (e): e is Extract<BattleEvent, { type: "damage" }> => e.type === "damage",
  );

const target = (resistances: CombatantDef["resistances"] = {}) => ({
  ...def("target", { maxHp: 1000, speed: 1 }),
  resistances,
});

describe("the halberd", () => {
  it("given a target weak to pierce, when a halberd hits it, then the hit pierces", () => {
    const hero = def("hero", { attack: 40, speed: 20 }, halberd);

    const [hit] = hits(
      attack([
        place(hero, "player", 0),
        place(target({ pierce: 2 }), "enemy", 0),
      ]),
    );

    expect(hit!.damageType).toBe("pierce");
  });

  it("given a target that resists slash and pierce, when a halberd hits it, then the hit chops", () => {
    const hero = def("hero", { attack: 40, speed: 20 }, halberd);

    const [hit] = hits(
      attack([
        place(hero, "player", 0),
        place(target({ slash: 0.5, pierce: 0.5 }), "enemy", 0),
      ]),
    );

    expect(hit!.damageType).toBe("chop");
  });
});

describe("the staff", () => {
  it("given a staff wielder in the back row, when it attacks, then it casts an arcane bolt", () => {
    const hero = def("hero", { attack: 40, speed: 20 }, staff);

    const [hit] = hits(
      attack([place(hero, "player", 0, 2), place(target(), "enemy", 0)]),
    );

    expect(hit!.damageType).toBe("arcane");
  });

  it("given a staff wielder in the front row facing the enemy's front row, when it attacks, then it swings a blunt blow", () => {
    const hero = def("hero", { attack: 40, speed: 20 }, staff);

    const [hit] = hits(
      attack([place(hero, "player", 0), place(target(), "enemy", 0)]),
    );

    expect(hit!.damageType).toBe("blunt");
  });

  it("given a staff wielder in the front row two columns from its target, when it attacks, then it casts a bolt", () => {
    const hero = def("hero", { attack: 40, speed: 20 }, staff);

    const [hit] = hits(
      attack(
        [place(hero, "player", 0), place(target(), "enemy", 2)],
        "enemy-2-0",
      ),
    );

    expect(hit!.damageType).toBe("arcane");
  });
});

describe("the crossbow", () => {
  it("given an enemy behind another in a far column, when a crossbow's reach is found, then it reaches both", () => {
    const hero = def("hero", { speed: 20 }, crossbow);
    const waiting = advance(
      createBattle(
        {
          placements: [
            place(hero, "player", 0),
            place(target(), "enemy", 4, 0),
            place(target(), "enemy", 4, 1),
          ],
        },
        3,
      ),
    ).state;
    const shooter = waiting.units.find((u) => u.defId === "hero")!;

    const reached = reachableTargets(waiting, shooter).map((u) => u.id);

    expect(reached).toEqual(["enemy-4-0", "enemy-4-1"]);
  });
});

describe("fists", () => {
  it("given two fighters alike but for speed, when each punches, then the faster hits harder by half its extra speed", () => {
    const slow = def("hero", { attack: 20, speed: 20 }, fists);
    const fast = def("hero", { attack: 20, speed: 40 }, fists);

    const [weak] = hits(
      attack([place(slow, "player", 0), place(target(), "enemy", 0)]),
    );
    const [strong] = hits(
      attack([place(fast, "player", 0), place(target(), "enemy", 0)]),
    );

    // Attack plus half of speed: 30 against 40.
    expect(strong!.amount / weak!.amount).toBeCloseTo(40 / 30, 1);
  });
});
