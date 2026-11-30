import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import type {
  BattleEvent,
  CombatantDef,
  Weapon,
} from "@jforge/battle/engine/types.ts";
import { anywhere, def, place } from "./helpers";

const dagger: Weapon = { ...anywhere, id: "dagger", damageType: "pierce" };

/** One basic attack by `hero` on `target`, with the events it made. */
function attack(hero: CombatantDef, target: CombatantDef, seed = 3) {
  const waiting = advance(
    createBattle(
      { placements: [place(hero, "player", 0), place(target, "enemy", 0)] },
      seed,
    ),
  ).state;
  return act(waiting, { type: "attack", targetId: "enemy-0-0" }).events;
}

const damage = (events: BattleEvent[]) =>
  events.filter(
    (e): e is Extract<BattleEvent, { type: "damage" }> => e.type === "damage",
  );

const target = def("target", { maxHp: 1000, speed: 1 });

describe("the off hand", () => {
  it("given a hero with a weapon in each hand, when it attacks, then both hands hit the target, the off hand with its own damage type", () => {
    const hero: CombatantDef = {
      ...def("hero", { attack: 40, speed: 20 }),
      offHand: dagger,
    };

    const hits = damage(attack(hero, target));

    expect(hits.map((h) => h.damageType)).toEqual(["slash", "pierce"]);
  });

  it("given a hero whose main hand hits at half power, when it attacks, then the hit deals about half", () => {
    const hero = def("hero", { attack: 40, speed: 20 });
    const half = def(
      "hero",
      { attack: 40, speed: 20 },
      { ...anywhere, power: 0.5 },
    );

    const [full] = damage(attack(hero, target));
    const [halved] = damage(attack(half, target));

    expect(halved!.amount).toBe(Math.round(full!.amount / 2));
  });

  it("given a target the main hand knocks out, when the hero attacks, then the off hand does not hit", () => {
    const hero: CombatantDef = {
      ...def("hero", { attack: 400, speed: 20 }),
      offHand: dagger,
    };
    const frail = def("frail", { maxHp: 1, speed: 1 });

    const hits = damage(attack(hero, frail));

    expect(hits).toHaveLength(1);
  });
});

describe("blocking", () => {
  it("given a target with a shield that always blocks, when a weapon hits it, then it is blocked and takes nothing", () => {
    const hero = def("hero", { attack: 40, speed: 20 });
    const wall: CombatantDef = { ...target, block: 1 };

    const events = attack(hero, wall);

    expect(events.some((e) => e.type === "blocked")).toBe(true);
    expect(damage(events)).toEqual([]);
  });

  it("given a target with no shield, when a weapon hits it, then nothing is blocked", () => {
    const hero = def("hero", { attack: 40, speed: 20 });

    const events = attack(hero, target);

    expect(events.some((e) => e.type === "blocked")).toBe(false);
  });
});
