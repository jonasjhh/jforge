import { describe, expect, it } from "vitest";
import { createFight } from "../fight";
import { MANA_PER_ATTACK, MANA_PER_HIT, type Fight } from "../fighter";
import {
  alliesOf,
  attack,
  bouldersOf,
  byId,
  damage,
  enemiesOf,
  heal,
  magical,
  mostHurt,
  nearest,
  physical,
} from "../fightWork";
import { nextRandom } from "../random";
import type { UnitDef } from "../types";
import { at, unit } from "./fighters";

const SEED = 7;
/** The variance the fight's next roll gives: between 0.9 and 1.1. */
const variance = (fight: Fight) => 0.9 + nextRandom(fight.random).value * 0.2;

/** A fight of a player "a" at (0, 0) against `foes` along row 3. */
const fightOf = (a: Partial<UnitDef> = {}, ...foes: Partial<UnitDef>[]) =>
  createFight(
    [
      at(unit({ id: "a", ...a }), "player", { col: 0, row: 0 }),
      ...foes.map((f, i) =>
        at(unit({ id: `e${i}`, ...f }), "enemy", { col: i, row: 3 }),
      ),
    ],
    SEED,
  );

describe("damage", () => {
  it("given a foe weak to fire, when it takes fire damage, then it loses the amount twice over, give or take the roll, and gains mana", () => {
    const fight = fightOf({}, { resistances: { fire: 2 } });
    const foe = fight.fighters[1]!;
    const want = Math.round(10 * 2 * variance(fight));

    const dealt = damage(fight, foe, 10, "fire");

    expect(dealt).toBe(want);
    expect(foe.hp).toBe(100 - want);
    expect(foe.mana).toBe(MANA_PER_HIT);
    expect(fight.events).toEqual([
      { kind: "damage", target: foe.id, amount: want },
    ]);
    expect(fight.random).toBe(nextRandom(SEED).state);
  });

  it("given a shielded foe, when it is hit, then the shield takes what it can and the rest comes off its HP", () => {
    const fight = fightOf({}, {});
    const foe = fight.fighters[1]!;
    foe.shield = 5;
    const want = Math.round(20 * variance(fight));

    const dealt = damage(fight, foe, 20, "slash");

    expect(dealt).toBe(want);
    expect(foe.shield).toBe(0);
    expect(foe.hp).toBe(100 - (want - 5));
  });

  it("given a shield bigger than the hit, when the foe is hit, then its HP is untouched", () => {
    const fight = fightOf({}, {});
    const foe = fight.fighters[1]!;
    foe.shield = 50;
    const want = Math.round(20 * variance(fight));

    damage(fight, foe, 20, "slash");

    expect(foe.shield).toBe(50 - want);
    expect(foe.hp).toBe(100);
  });

  it("given a foe immune to poison, when it takes poison damage, then nothing happens", () => {
    const fight = fightOf({}, { resistances: { poison: 0 } });
    const foe = fight.fighters[1]!;

    const dealt = damage(fight, foe, 50, "poison");

    expect(dealt).toBe(0);
    expect(foe.hp).toBe(100);
    expect(foe.mana).toBe(0);
    expect(fight.events).toEqual([]);
    expect(fight.random).toBe(SEED);
  });

  it("given a fallen foe, when it is hit, then nothing happens", () => {
    const fight = fightOf({}, {});
    const foe = fight.fighters[1]!;
    foe.hp = 0;

    const dealt = damage(fight, foe, 50, "slash");

    expect(dealt).toBe(0);
    expect(fight.events).toEqual([]);
  });

  it("given a feeble hit, when it lands, then it still deals 1", () => {
    const fight = fightOf({}, {});

    const dealt = damage(fight, fight.fighters[1]!, 0.01, "slash");

    expect(dealt).toBe(1);
  });

  it("given a hit bigger than the foe's HP, when it lands, then the foe falls at 0 HP", () => {
    const fight = fightOf({}, {});
    const foe = fight.fighters[1]!;
    foe.hp = 5;

    damage(fight, foe, 50, "slash");

    expect(foe.hp).toBe(0);
    expect(fight.events.map((e) => e.kind)).toEqual(["damage", "fall"]);
  });
});

describe("heal", () => {
  it("given a hurt ally, when it is healed, then it gains the rounded amount", () => {
    const fight = fightOf();
    const a = fight.fighters[0]!;
    a.hp = 50;

    heal(fight, a, 10.6);

    expect(a.hp).toBe(61);
    expect(fight.events).toEqual([{ kind: "heal", target: a.id, amount: 11 }]);
  });

  it("given an ally nearly whole, when it is healed, then it stops at its max HP", () => {
    const fight = fightOf();
    const a = fight.fighters[0]!;
    a.hp = 95;

    heal(fight, a, 30);

    expect(a.hp).toBe(100);
    expect(fight.events).toEqual([{ kind: "heal", target: a.id, amount: 5 }]);
  });

  it("given an unhurt ally, when it is healed, then nothing is reported", () => {
    const fight = fightOf();

    heal(fight, fight.fighters[0]!, 30);

    expect(fight.events).toEqual([]);
  });

  it("given a fallen ally, when it is healed, then it stays down", () => {
    const fight = fightOf();
    const a = fight.fighters[0]!;
    a.hp = 0;

    heal(fight, a, 30);

    expect(a.hp).toBe(0);
  });
});

describe("physical and magical hits", () => {
  it("given a foe with 50 defence, when it is hit at power 1.5 half piercing, then it takes attack x power x 50 / 75 of the weapon's type", () => {
    const fight = fightOf(
      {},
      {
        stats: { ...unit().stats, defence: 50 },
        resistances: { slash: 2 },
      },
    );
    const want = Math.round(10 * 1.5 * (50 / 75) * 2 * variance(fight));

    const dealt = physical(
      fight,
      fight.fighters[0]!,
      fight.fighters[1]!,
      1.5,
      0.5,
    );

    expect(dealt).toBe(want);
  });

  it("given a foe with 50 defence, when it is hit without piercing, then it takes attack x power x 50 / 100", () => {
    const fight = fightOf({}, { stats: { ...unit().stats, defence: 50 } });
    const want = Math.round(10 * 2 * 0.5 * variance(fight));

    const dealt = physical(fight, fight.fighters[0]!, fight.fighters[1]!, 2);

    expect(dealt).toBe(want);
  });

  it("given a foe with 50 spirit weak to cold, when a spell of power 3 hits it, then it takes magic x power x 50 / 100, twice over", () => {
    const fight = fightOf(
      { stats: { ...unit().stats, magic: 20 } },
      { stats: { ...unit().stats, spirit: 50 }, resistances: { cold: 2 } },
    );
    const want = Math.round(20 * 3 * 0.5 * 2 * variance(fight));

    const dealt = magical(
      fight,
      fight.fighters[0]!,
      fight.fighters[1]!,
      3,
      "cold",
    );

    expect(dealt).toBe(want);
  });

  it("given an attacker, when it attacks, then the attack is reported before the damage and the attacker gains mana", () => {
    const fight = fightOf({}, {});
    const [a, foe] = fight.fighters as [
      Fight["fighters"][0],
      Fight["fighters"][0],
    ];

    attack(fight, a, foe);

    expect(fight.events.map((e) => e.kind)).toEqual(["attack", "damage"]);
    expect(fight.events[0]).toEqual({
      kind: "attack",
      source: a.id,
      target: foe.id,
    });
    expect(a.mana).toBe(MANA_PER_ATTACK);
    expect(foe.hp).toBeLessThan(100);
  });
});

describe("who is who", () => {
  it("given a fight with a fallen foe, a boulder and an ally, when sides are listed, then the fallen are left out and boulders count as foes but not allies", () => {
    const fight = createFight(
      [
        at(unit({ id: "a" }), "player", { col: 0, row: 0 }),
        at(unit({ id: "b" }), "player", { col: 1, row: 0 }),
        at(unit({ id: "rock", obstacle: true }), "player", { col: 2, row: 0 }),
        at(unit({ id: "e" }), "enemy", { col: 0, row: 3 }),
        at(unit({ id: "down" }), "enemy", { col: 1, row: 3 }),
      ],
      SEED,
    );
    const [a, b, rock, e, down] = fight.fighters;
    down!.hp = 0;
    rock!.ownerId = a!.id;

    const allies = alliesOf(fight, a!);
    const foes = enemiesOf(fight, e!);
    const boulders = bouldersOf(fight, a!);

    expect(allies).toEqual([a, b]);
    expect(foes).toEqual([a, b, rock]);
    expect(enemiesOf(fight, a!)).toEqual([e]);
    expect(boulders).toEqual([rock]);
    expect(byId(fight, e!.id)).toBe(e);
    expect(byId(fight, down!.id)).toBeUndefined();
    expect(byId(fight, null)).toBeUndefined();
  });

  it("given one foe nearer than the rest, when the nearest is found, then it is that one and no roll is used", () => {
    const fight = fightOf({}, {}, {}, {});
    const [a, near, far] = fight.fighters;
    near!.hex = { col: 0, row: 1 };
    far!.hex = { col: 0, row: 5 };

    const found = nearest(fight, a!, fight.fighters.slice(1));

    expect(found).toBe(near);
    expect(fight.random).toBe(SEED);
  });

  it("given foes tied for nearest, when the nearest is found, then the fight's roll picks one of them", () => {
    const fight = fightOf({}, {}, {}, {});
    const [a, e0, e1, e2] = fight.fighters;
    e0!.hex = { col: 0, row: 2 };
    e1!.hex = { col: 1, row: 2 };
    e2!.hex = { col: 0, row: 6 };
    const tied = [e0!, e1!].sort((x, y) => x.id.localeCompare(y.id));
    const want = tied[Math.floor(nextRandom(SEED).value * 2)];

    const found = nearest(fight, a!, [e2!, e1!, e0!]);

    expect(found).toBe(want);
    expect(fight.random).toBe(nextRandom(SEED).state);
  });

  it("given nobody to choose from, when the nearest is found, then there is none", () => {
    const fight = fightOf();

    const found = nearest(fight, fight.fighters[0]!, []);

    expect(found).toBeUndefined();
  });

  it("given allies at different shares of their HP, when the most hurt is found, then it is the lowest share, a tie going by id", () => {
    const fight = fightOf(
      {},
      { stats: { ...unit().stats, maxHp: 200 } },
      {},
      {},
    );
    const [a, big, small, same] = fight.fighters;
    big!.hp = 110;
    small!.hp = 60;
    same!.hp = 50;
    a!.hp = 50;

    const lowest = mostHurt([big!, small!, same!, a!]);

    expect(lowest).toBe(
      [a!, same!].sort((x, y) => x.id.localeCompare(y.id))[0],
    );
    expect(mostHurt([big!, small!])).toBe(big);
  });
});
