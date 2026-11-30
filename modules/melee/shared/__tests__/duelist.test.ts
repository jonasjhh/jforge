import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { BARE_HANDS, disarmWeapon } from "@jforge/battle/engine/disarm.ts";
import { knockOutIfDown } from "@jforge/battle/engine/damage.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import { effectiveStat } from "@jforge/battle/engine/stats.ts";
import {
  applyStatus,
  cleanse,
  runDueTicks,
} from "@jforge/battle/engine/status.ts";
import { describeEvent } from "@jforge/battle/screen/describeEvent.ts";
import { catalogue } from "@jforge/content/catalogue";
import { creatureOf, effectSummary } from "@jforge/rules/core";
import type {
  BattleState,
  Cell,
  CombatantDef,
  Placement,
  Skill,
  StatusDef,
  Unit,
  Weapon,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

/** The catalogue's Duelist, which melee doesn't field, to try its skills. */
const duelist = creatureOf(catalogue(), "class-duelist")! as CombatantDef;
const skillOf = (id: string) => duelist.skills!.find((s) => s.id === id)!;
const statusOf = (skill: Skill) =>
  (skill.effect as { type: "status"; status: StatusDef }).status;

const blade: Weapon = {
  id: "blade",
  name: "Blade",
  columns: 1,
  depth: 1,
  damageType: "slash",
  kind: "melee",
};
const bow: Weapon = { ...blade, id: "bow", name: "Bow", kind: "ranged" };
const fangs: Weapon = { ...blade, id: "fangs", name: "Fangs", natural: true };
const knife: Weapon = { ...blade, id: "knife", name: "Knife" };

const unit = (s: BattleState, id: string): Unit =>
  s.units.find((u) => u.id === id)!;
const fast = (d: CombatantDef) => ({ ...d, stats: { ...d.stats, speed: 50 } });
const skillOn = (skillId: string, cell: Cell) =>
  ({ type: "skill", skillId, cell }) as const;
const FOE: Cell = { side: "enemy", col: 2, row: 0 };

/** The Duelist at player 2,`row` and `foe` at enemy 2,0; the first fast one acts. */
function battle(duelistDef: CombatantDef, foe: Placement, row = 0) {
  return advance(
    createBattle({ placements: [place(duelistDef, "player", 2, row), foe] }, 1),
  ).state;
}

/** A fast foe holding `weapon` that is ready to act, with the Duelist parrying. */
function parrying(weapon: Weapon, extra: Partial<CombatantDef> = {}) {
  const state = battle(
    { ...duelist, stats: { ...duelist.stats, speed: 1 } },
    place({ ...def("foe", { speed: 50 }, weapon), ...extra }, "enemy", 2, 0, {
      control: "player",
    }),
  );
  const bearer = unit(state, "player-2-0");
  applyStatus(state, bearer, bearer, statusOf(skillOf("parry")), []);
  return state;
}

describe("Duelist", () => {
  it("given the catalogue, when the Duelist is read, then it holds a plain sword in leather with its five skills and no Dual Wield", () => {
    const archetype = catalogue().archetypes.find(
      (a) => a.id === "class-duelist",
    );

    const shape = {
      weapon: archetype?.weapon.name,
      proficiencies: archetype?.proficiencies,
      passives: archetype?.passives ?? [],
      skills: archetype?.skills,
    };

    expect(shape).toEqual({
      weapon: "Sword",
      proficiencies: ["sword", "leather"],
      passives: [],
      skills: ["lunge", "parry", "footwork", "puncture", "disarm"],
    });
  });
});

describe("Parry", () => {
  it("given the Duelist parrying, when a melee foe attacks it, then it takes nothing, its Parry is spent and it ripostes", () => {
    const state = parrying(blade);
    const hp = unit(state, "player-2-0").hp;

    const { state: after, events } = act(state, {
      type: "attack",
      targetId: "player-2-0",
    });

    const bearer = unit(after, "player-2-0");
    expect(bearer.hp).toBe(hp);
    expect(bearer.statuses.some((s) => s.effect === "parry")).toBe(false);
    expect(events).toContainEqual({
      type: "parried",
      unitId: "player-2-0",
      byId: "enemy-2-0",
    });
    expect(events).toContainEqual({
      type: "riposted",
      unitId: "enemy-2-0",
      byId: "player-2-0",
    });
    expect(unit(after, "enemy-2-0").hp).toBeLessThan(100);
  });

  it("given the Duelist parrying a dual-wielding foe, when it attacks, then neither hand lands", () => {
    const state = parrying(blade, { offHand: knife });
    const hp = unit(state, "player-2-0").hp;

    const { state: after } = act(state, {
      type: "attack",
      targetId: "player-2-0",
    });

    expect(unit(after, "player-2-0").hp).toBe(hp);
  });

  it("given the Duelist parrying, when a ranged foe shoots it, then the shot lands and the Parry stays", () => {
    const state = parrying(bow);
    const hp = unit(state, "player-2-0").hp;

    const { state: after, events } = act(state, {
      type: "attack",
      targetId: "player-2-0",
    });

    const bearer = unit(after, "player-2-0");
    expect(bearer.hp).toBeLessThan(hp);
    expect(bearer.statuses.some((s) => s.effect === "parry")).toBe(true);
    expect(events.some((e) => e.type === "riposted")).toBe(false);
  });

  it("given the Duelist parrying, when a melee foe uses a single-target strike on it, then the strike is parried", () => {
    const puncture = skillOf("puncture");
    const state = parrying(blade, {
      skills: [puncture],
      stats: { ...def("foe").stats, speed: 50, maxMp: 20 },
    });
    const hp = unit(state, "player-2-0").hp;

    const { state: after, events } = act(
      state,
      skillOn(puncture.id, { side: "player", col: 2, row: 0 }),
    );

    expect(unit(after, "player-2-0").hp).toBe(hp);
    expect(events.some((e) => e.type === "riposted")).toBe(true);
  });

  it("given the Duelist parrying, when a melee foe previews a blow on it, then it would deal nothing", () => {
    const state = parrying(blade);

    const preview = previewDamage(
      unit(state, "enemy-2-0"),
      unit(state, "player-2-0"),
    );

    expect(preview?.amount).toBe(0);
  });

  it("given a melee foe facing the Duelist, when the AI weighs Parry, then it is worth something until one is up", () => {
    const state = parrying(blade);
    const bearer = unit(state, "player-2-0");

    const self: Cell = { side: "player", col: 2, row: 0 };

    const up = skillValue(state, bearer, skillOf("parry"), self);
    bearer.statuses = [];
    const down = skillValue(state, bearer, skillOf("parry"), self);

    expect(down - up).toBe(1);
  });

  it("given the Parry status, when it is summarised and its events described, then the words say so", () => {
    const state = parrying(blade);
    const [me, foe] = ["player-2-0", "enemy-2-0"];

    const words = [
      effectSummary(skillOf("parry")),
      describeEvent(state, { type: "parried", unitId: me, byId: foe }),
      describeEvent(state, { type: "riposted", unitId: foe, byId: me }),
    ];

    expect(words).toEqual([
      expect.stringContaining("parries the next melee hit"),
      expect.stringMatching(/Duelist parries foe's blow/),
      expect.stringMatching(/Duelist ripostes against foe/),
    ]);
  });
});

describe("Disarm", () => {
  const disarm = skillOf("disarm");
  /** The Duelist (fast) at the front, disarming a foe holding `weapon`. */
  const disarmed = (weapon: Weapon, extra: Partial<CombatantDef> = {}) =>
    act(
      battle(
        fast(duelist),
        place({ ...def("foe", { speed: 1 }, weapon), ...extra }, "enemy", 2, 0),
      ),
      skillOn(disarm.id, FOE),
    );

  it("given a foe with a sword and a knife, when the Duelist disarms it, then its main hand is bare and its off hand keeps the knife", () => {
    const { state } = disarmed(blade, { offHand: knife });

    const foe = unit(state, "enemy-2-0");

    expect(foe.weapon).toEqual(BARE_HANDS);
    expect(foe.offHand?.name).toBe("Knife");
    expect(foe.disarmed?.name).toBe("Blade");
    expect(foe.statuses.map((s) => s.effect)).toEqual(["disarm"]);
    expect(foe.hp).toBeLessThan(100);
  });

  it("given a foe with fangs, when the Duelist disarms it, then the blow lands but the fangs stay", () => {
    const { state } = disarmed(fangs);

    const foe = unit(state, "enemy-2-0");

    expect(foe.weapon.name).toBe("Fangs");
    expect(foe.statuses).toEqual([]);
    expect(foe.hp).toBeLessThan(100);
  });

  it("given a disarmed foe, when its Disarmed status runs out, then it holds its weapon again", () => {
    const { state } = disarmed(blade);
    const foe = unit(state, "enemy-2-0");
    state.time = foe.statuses[0]!.nextTickAt;

    runDueTicks(state, []);

    expect(foe.weapon.name).toBe("Blade");
    expect(foe.disarmed).toBeUndefined();
  });

  it("given a disarmed foe, when it is knocked out, then it holds its weapon again", () => {
    const { state } = disarmed(blade);
    const foe = unit(state, "enemy-2-0");
    foe.hp = 0;

    knockOutIfDown(state, foe, []);

    expect(foe.weapon.name).toBe("Blade");
  });

  it("given a disarmed foe, when it is cleansed, then it holds its weapon again", () => {
    const { state } = disarmed(blade);
    const foe = unit(state, "enemy-2-0");

    cleanse(foe, []);

    expect(foe.weapon.name).toBe("Blade");
  });

  it("given a disarmed foe, when it is disarmed again, then it still gets its own weapon back", () => {
    const { state } = disarmed(blade);
    const foe = unit(state, "enemy-2-0");

    disarmWeapon(foe);
    cleanse(foe, []);

    expect(foe.weapon.name).toBe("Blade");
  });

  it("given a disarmed foe in a form, when it is cleansed, then its weapon waits for it out of the form", () => {
    const { state } = disarmed(blade);
    const foe = unit(state, "enemy-2-0");
    foe.shifted = {
      skillId: "bear-form",
      name: "Bear Form",
      base: { ...foe.base },
      weapon: BARE_HANDS,
      hpGained: 0,
    };
    foe.weapon = fangs;

    cleanse(foe, []);

    expect(foe.shifted.weapon.name).toBe("Blade");
    expect(foe.weapon.name).toBe("Fangs");
  });
});

describe("Lunge, Footwork and Puncture", () => {
  it("given the Duelist in the middle row, when it lunges at a foe in another column, then it stands at the front of that column", () => {
    const state = battle(
      fast(duelist),
      place(def("foe", { speed: 1 }), "enemy", 3, 1),
      1,
    );

    const { state: after } = act(
      state,
      skillOn("lunge", { side: "enemy", col: 3, row: 1 }),
    );

    expect(unit(after, "player-2-1").position).toEqual({ col: 3, row: 0 });
    expect(unit(after, "enemy-3-1").hp).toBeLessThan(100);
  });

  it("given the Duelist, when it uses Footwork, then its speed is x1.3", () => {
    const state = battle(
      fast(duelist),
      place(def("foe", { speed: 1 }), "enemy", 0, 2),
    );
    const before = effectiveStat(unit(state, "player-2-0"), "speed");

    const { state: after } = act(
      state,
      skillOn("footwork", { side: "player", col: 2, row: 0 }),
    );

    expect(effectiveStat(unit(after, "player-2-0"), "speed")).toBeCloseTo(
      before * 1.3,
    );
  });

  it("given an armoured foe, when the Duelist previews Puncture, then it beats the same strike without the pierce", () => {
    const puncture = skillOf("puncture");
    const plain: Skill = {
      ...puncture,
      effect: { type: "strike", power: 0.9 },
    };
    const state = battle(
      fast(duelist),
      place(def("foe", { speed: 1, defence: 30 }), "enemy", 2, 0),
    );
    const [me, foe] = [unit(state, "player-2-0"), unit(state, "enemy-2-0")];

    const pierced = previewDamage(me, foe, puncture)!.amount;
    const blunt = previewDamage(me, foe, plain)!.amount;

    expect(pierced).toBeGreaterThan(blunt);
  });
});
