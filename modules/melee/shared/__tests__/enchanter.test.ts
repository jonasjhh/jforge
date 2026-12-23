import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { runGroundTicks } from "@jforge/battle/engine/ground.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import { validateSkill } from "@jforge/battle/engine/skillAim.ts";
import { reachableTargets } from "@jforge/battle/engine/reach.ts";
import { strikeStagger } from "@jforge/battle/engine/stagger.ts";
import { effectiveStat, hasStatus } from "@jforge/battle/engine/stats.ts";
import { applyDamage } from "@jforge/battle/engine/damage.ts";
import {
  applyModifier,
  applyStatus,
  runDueTicks,
} from "@jforge/battle/engine/status.ts";
import { describeEvent } from "@jforge/battle/screen/describeEvent.ts";
import { catalogue } from "@jforge/content/catalogue";
import { creatureOf, effectSummary } from "@jforge/rules/core";
import type {
  BattleEvent,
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

/** The catalogue's Enchanter, which melee doesn't field, to try its skills. */
const enchanter = creatureOf(catalogue(), "class-enchanter")! as CombatantDef;
const skillOf = (id: string) => enchanter.skills!.find((s) => s.id === id)!;
const mirrorStatus = (
  skillOf("mirror-image").effect as { type: "status"; status: StatusDef }
).status;

const poison: StatusDef = {
  id: "poison",
  name: "Poison",
  effect: "damage",
  harmful: true,
  stat: "attack",
  power: 1,
  interval: 30,
  ticks: 5,
  damageType: "poison",
};
const regrowth: StatusDef = {
  ...poison,
  id: "regrowth",
  name: "Regrowth",
  effect: "heal",
  harmful: false,
};
const slow = {
  name: "Slow",
  stat: "speed",
  op: "mul",
  value: 0.7,
  duration: 100,
  harmful: true,
} as const;
const haste = { ...slow, name: "Haste", value: 1.3, harmful: false };

const blade: Weapon = {
  id: "blade",
  name: "Blade",
  columns: 1,
  depth: 1,
  damageType: "slash",
  kind: "melee",
};
const bow: Weapon = { ...blade, id: "bow", columns: "any", kind: "ranged" };
const bolt: Skill = {
  id: "bolt",
  name: "Bolt",
  category: "spell",
  description: "",
  mpCost: 0,
  target: "enemy",
  area: "single",
  effect: { type: "damage", kind: "magical", element: "fire", power: 1 },
};
const thrust: Skill = {
  ...bolt,
  id: "thrust",
  category: "skill",
  effect: { type: "strike", power: 1 },
};
const fan: Skill = { ...bolt, id: "fan", area: "row" };

const ALLY: Cell = { side: "player", col: 2, row: 0 };
const FOE: Cell = { side: "enemy", col: 2, row: 0 };
const unit = (s: BattleState, id: string): Unit =>
  s.units.find((u) => u.id === id)!;
const cast = (skillId: string, cell: Cell) =>
  ({ type: "skill", skillId, cell }) as const;

/** The Enchanter at player 2,2 to act, an ally before it, a foe facing them. */
function turn(ally: Partial<CombatantDef> = {}, foe = def("foe")) {
  const placements: Placement[] = [
    place(
      { ...enchanter, stats: { ...enchanter.stats, speed: 50 } },
      "player",
      2,
      2,
    ),
    place({ ...def("ally", { defence: 10 }, blade), ...ally }, "player", 2, 0),
    place(foe, "enemy", 2, 0),
  ];
  return advance(createBattle({ placements }, 1)).state;
}

/** A fast foe with `weapon` and `skills` to act on a mirrored ally. */
function mirroredTurn(weapon: Weapon, skills: Skill[] = []) {
  const foe = { ...def("foe", { speed: 60, magic: 20 }, weapon), skills };
  const { state } = advance(
    createBattle(
      {
        placements: [
          place(def("ally", {}, blade), "player", 2, 0),
          place(foe, "enemy", 2, 0, { control: "player" }),
        ],
      },
      1,
    ),
  );
  const ally = unit(state, "player-2-0");
  applyStatus(state, ally, ally, mirrorStatus, []);
  return state;
}

const types = (events: BattleEvent[]) => events.map((e) => e.type);

describe("Summon Magic Blade", () => {
  it("given an empty cell on its side, when the Enchanter casts it, then a frail sword that slashes hard stands there", () => {
    const state = turn();

    const { state: after } = act(
      state,
      cast("summon-magic-blade", { side: "player", col: 1, row: 0 }),
    );

    const sword = after.units.find((u) => u.name === "Magic Blade")!;
    expect(sword.position).toEqual({ col: 1, row: 0 });
    expect(sword.weapon).toMatchObject({ damageType: "slash", kind: "melee" });
    expect(sword.base.attack).toBeGreaterThan(enchanter.stats.attack * 3);
    expect(sword.hp).toBeLessThan(enchanter.stats.maxHp / 4);
  });
});

describe("the Magic Blade's attack", () => {
  it.each([
    ["as they are", 1, 2],
    ["with their magic doubled", 2, 4],
  ])(
    "given an Enchanter %s, when they summon it, then its attack goes by their magic then",
    (_, factor, times) => {
      const state = turn();
      const caster = unit(state, "player-2-2");
      const boost = { ...haste, stat: "magic", value: factor } as const;
      applyModifier(state, caster, boost, []);

      const { state: after } = act(
        state,
        cast("summon-magic-blade", { side: "player", col: 1, row: 0 }),
      );

      const sword = after.units.find((u) => u.name === "Magic Blade")!;
      expect(sword.base.attack).toBe(enchanter.stats.magic * times);
    },
  );
});

describe("Reinforce Armour", () => {
  it.each([
    ["heavy", 12, 28],
    ["light", 1, 16],
  ])(
    "given an ally in %s armour of %i defence, when it is reinforced, then its defence of 10 becomes %i",
    (_, armour, expected) => {
      const state = turn({ armour });

      const { state: after } = act(state, cast("reinforce-armour", ALLY));

      const defence = effectiveStat(unit(after, "player-2-0"), "defence");
      expect(defence).toBe(expected);
    },
  );

  it("given an ally without armour, when it is aimed at, then it is refused", () => {
    const state = turn();
    const caster = unit(state, "player-2-2");

    const refusal = validateSkill(
      state,
      caster,
      skillOf("reinforce-armour"),
      ALLY,
    );

    expect(refusal).toBe("ally wears no armour");
  });

  it("given two allies in armour, when the AI weighs them, then the heavier armour is worth more and one already reinforced nothing", () => {
    const value = (armour: number, already = false) => {
      const state = turn({ armour });
      const ally = unit(state, "player-2-0");
      if (already) {
        applyModifier(state, ally, { ...haste, name: "Reinforce Armour" }, []);
      }
      const caster = unit(state, "player-2-2");
      return skillValue(state, caster, skillOf("reinforce-armour"), ALLY);
    };

    const [heavy, light, again] = [value(20), value(2), value(20, true)];

    expect(heavy).toBeGreaterThan(light);
    expect(light).toBeGreaterThan(again);
  });
});

describe("Mirror Image", () => {
  it.each([
    ["melee attack", blade, { type: "attack", targetId: "player-2-0" }],
    ["ranged attack", bow, { type: "attack", targetId: "player-2-0" }],
    ["strike", blade, cast("thrust", ALLY)],
    ["single-target spell", bow, cast("bolt", ALLY)],
  ] as const)(
    "given an ally behind an illusion, when a foe's %s hits it, then it strikes the illusion and the illusion is gone",
    (_, weapon, command) => {
      const state = mirroredTurn(weapon, [thrust, bolt]);

      const { state: after, events } = act(state, command);

      const ally = unit(after, "player-2-0");
      expect(ally.hp).toBe(ally.base.maxHp);
      expect(hasStatus(ally, "mirrorImage")).toBe(false);
      expect(types(events)).toContain("mirrored");
    },
  );

  it("given an ally behind an illusion, when an area spell hits it, then it is hurt and keeps the illusion", () => {
    const state = mirroredTurn(bow, [fan]);

    const { state: after } = act(state, cast("fan", ALLY));

    const ally = unit(after, "player-2-0");
    expect(ally.hp).toBeLessThan(ally.base.maxHp);
    expect(hasStatus(ally, "mirrorImage")).toBe(true);
  });

  it("given a hurt ally and a healthy one, when the AI weighs an illusion, then the hurt one's is worth more", () => {
    const value = (hp: number) => {
      const state = turn();
      unit(state, "player-2-0").hp = hp;
      const caster = unit(state, "player-2-2");
      return skillValue(state, caster, skillOf("mirror-image"), ALLY);
    };

    const [hurt, healthy] = [value(20), value(100)];

    expect(hurt).toBeGreaterThan(healthy);
  });
});

/** The foe of a turn with `count` harmful effects on it, and a helpful one. */
function hexed(count: number) {
  const state = turn();
  const foe = unit(state, "enemy-2-0");
  for (let i = 0; i < count; i++) {
    applyModifier(state, foe, { ...slow, name: `Hex ${i}` }, []);
  }
  applyModifier(state, foe, haste, []);
  return { state, foe, caster: unit(state, "player-2-2") };
}

describe("Unravel", () => {
  it("given a foe with two harmful effects and a helpful one, when it is unravelled, then it is hurt and only the helpful one stays", () => {
    const { state } = hexed(1);
    const caster = unit(state, "player-2-2");
    applyStatus(state, caster, unit(state, "enemy-2-0"), poison, []);

    const { state: after, events } = act(state, cast("unravel", FOE));

    const foe = unit(after, "enemy-2-0");
    expect(foe.hp).toBeLessThan(foe.base.maxHp);
    expect(foe.statuses).toEqual([]);
    expect(foe.modifiers.map((m) => m.source)).toEqual(["Haste"]);
    expect(
      events.filter((e) => e.type === "statusRemoved" && e.unravelled),
    ).toHaveLength(2);
  });

  it("given foes with one, two, five and seven harmful effects, when it is previewed, then each adds as much up to five", () => {
    const amount = (count: number) => {
      const { caster, foe } = hexed(count);
      return previewDamage(caster, foe, skillOf("unravel"))!.amount;
    };

    const [one, two, five, seven] = [1, 2, 5, 7].map(amount);

    expect(Math.abs(two! - 2 * one!)).toBeLessThanOrEqual(1);
    expect(Math.abs(five! - 5 * one!)).toBeLessThanOrEqual(3);
    expect(seven).toBe(five);
  });

  it("given a foe with no harmful effects, when it is aimed at, then it is refused", () => {
    const { state, caster } = hexed(0);

    const refusal = validateSkill(state, caster, skillOf("unravel"), FOE);

    expect(refusal).toBe("foe has no harmful effects");
  });

  it("given a foe it would knock out and one it wouldn't, when the AI weighs it, then ending the effects costs it only on the one left standing", () => {
    const value = (hp: number) => {
      const { state, caster, foe } = hexed(2);
      foe.hp = hp;
      return skillValue(state, caster, skillOf("unravel"), FOE);
    };

    const [falls, stands] = [value(5), value(100)];

    expect(falls).toBeGreaterThan(stands);
  });
});

describe("Prolong", () => {
  it("given an ally with a helpful and a harmful effect, when it is prolonged, then only the helpful one lasts half as long again", () => {
    const state = turn();
    const ally = unit(state, "player-2-0");
    applyModifier(state, ally, haste, []);
    applyModifier(state, ally, slow, []);

    const { state: after } = act(state, cast("prolong", ALLY));

    const left = (source: string) =>
      unit(after, "player-2-0").modifiers.find((m) => m.source === source)!
        .expiresAt! - state.time;
    expect(left("Haste")).toBeCloseTo(150);
    expect(left("Slow")).toBeCloseTo(100);
  });

  it("given a poisoned foe, when it is prolonged, then the poison ticks half as many times more", () => {
    const state = turn();
    const caster = unit(state, "player-2-2");
    applyStatus(state, caster, unit(state, "enemy-2-0"), poison, []);

    const { state: after } = act(state, cast("prolong", FOE));

    expect(unit(after, "enemy-2-0").statuses[0]!.ticksLeft).toBe(8);
  });

  it("given an ally behind an illusion, when it is prolonged, then the illusion stays half as long again", () => {
    const state = turn();
    const ally = unit(state, "player-2-0");
    applyStatus(state, ally, ally, mirrorStatus, []);

    const { state: after } = act(state, cast("prolong", ALLY));

    const [image] = unit(after, "player-2-0").statuses;
    expect(image!.nextTickAt - state.time).toBeCloseTo(450);
  });

  it("given an effect prolonged already, when it is aimed at again, then it is refused until the effect is put on afresh", () => {
    const state = turn();
    applyModifier(state, unit(state, "player-2-0"), haste, []);
    const { state: after } = act(state, cast("prolong", ALLY));
    const caster = unit(after, "player-2-2");
    const refusal = () =>
      validateSkill(after, caster, skillOf("prolong"), ALLY);

    const again = refusal();
    applyModifier(after, unit(after, "player-2-0"), haste, []);
    const afresh = refusal();

    expect([again, afresh]).toEqual(["ally has nothing to prolong", null]);
  });

  it("given a poisoned foe, a hurt ally healing and a hasted one, when the AI weighs prolonging each, then all are worth something", () => {
    const value = (cell: Cell, on: (s: BattleState, c: Unit) => void) => {
      const state = turn();
      const caster = unit(state, "player-2-2");
      unit(state, "player-2-0").hp = 30;
      on(state, caster);
      return skillValue(state, caster, skillOf("prolong"), cell);
    };

    const values = [
      value(FOE, (s, c) => applyStatus(s, c, unit(s, "enemy-2-0"), poison, [])),
      value(ALLY, (s, c) =>
        applyStatus(s, c, unit(s, "player-2-0"), regrowth, []),
      ),
      value(ALLY, (s) => applyModifier(s, unit(s, "player-2-0"), haste, [])),
    ];

    expect(values.every((v) => v > 0)).toBe(true);
  });
});

describe("Enfeeble", () => {
  it.each([
    ["a weapon attack", undefined],
    ["a spell", bolt],
  ])(
    "given a foe, when it is enfeebled, then %s of its deals x0.7",
    (_, skill) => {
      const foe = { attack: 100, magic: 100 };
      const state = turn({}, def("foe", foe));
      const dealt = (s: BattleState) =>
        previewDamage(unit(s, "enemy-2-0"), unit(s, "player-2-0"), skill)!
          .amount;

      const { state: after } = act(state, cast("enfeeble", FOE));

      expect(Math.abs(dealt(after) - 0.7 * dealt(state))).toBeLessThan(1);
    },
  );

  it("given a foe with nothing harmful on it, when it is enfeebled, then it can be unravelled", () => {
    const { state } = hexed(0);

    const { state: after } = act(state, cast("enfeeble", FOE));

    const caster = unit(after, "player-2-2");
    expect(validateSkill(after, caster, skillOf("unravel"), FOE)).toBeNull();
  });

  it("given an enfeebled foe and a fresh one, when the AI weighs it, then only the fresh one is worth it", () => {
    const { state, caster } = hexed(0);
    const value = (s: BattleState) =>
      skillValue(s, unit(s, caster.id), skillOf("enfeeble"), FOE);

    const { state: after } = act(state, cast("enfeeble", FOE));

    expect(value(state)).toBeGreaterThan(0);
    expect(value(after)).toBeLessThanOrEqual(0);
  });
});

const edgeStatus = (
  skillOf("arcane-edge").effect as { type: "status"; status: StatusDef }
).status;

/** An ally with `extra` to act, facing a foe, edged by an Enchanter if asked. */
function edgedTurn(edged: boolean, extra: Partial<CombatantDef> = {}) {
  const ally = { ...def("ally", { speed: 60, attack: 20 }, blade), ...extra };
  const { state } = advance(
    createBattle(
      {
        placements: [
          place(ally, "player", 2, 0, { control: "player" }),
          place(enchanter, "player", 2, 2),
          place(def("foe", { maxHp: 500 }), "enemy", 2, 0),
        ],
      },
      1,
    ),
  );
  const caster = unit(state, "player-2-2");
  if (edged) {
    applyStatus(state, caster, unit(state, "player-2-0"), edgeStatus, []);
  }
  return state;
}
const attack = { type: "attack", targetId: "enemy-2-0" } as const;
const arcaneHits = (events: BattleEvent[]) =>
  events.filter((e) => e.type === "damage" && e.damageType === "arcane");

describe("Arcane Edge", () => {
  it.each([
    ["an attack", {}, attack],
    ["an attack with two weapons", { offHand: blade }, attack],
    ["a strike", { skills: [thrust] }, cast("thrust", FOE)],
    [
      "a strike of two hits",
      {
        skills: [{ ...thrust, effect: { type: "strike", power: 1, hits: 2 } }],
      },
      cast("thrust", FOE),
    ],
  ] as [string, Partial<CombatantDef>, typeof attack][])(
    "given an ally with it, when they land %s, then the target takes about half the caster's magic as arcane damage, once",
    (_, extra, command) => {
      const state = edgedTurn(true, extra);

      const { events } = act(state, command);

      const hits = arcaneHits(events);
      expect(hits).toHaveLength(1);
      const { amount } = hits[0] as { amount: number };
      const half = enchanter.stats.magic / 2;
      expect(Math.abs(amount - half)).toBeLessThanOrEqual(0.2 * half + 1);
    },
  );

  it("given an ally with it, when they cast a spell, then it adds nothing", () => {
    const state = edgedTurn(true, { skills: [bolt] });

    const { events } = act(state, cast("bolt", FOE));

    expect(arcaneHits(events)).toEqual([]);
  });

  it("given a foe behind an illusion, when an ally with it attacks, then it adds nothing", () => {
    const state = edgedTurn(true);
    const foe = unit(state, "enemy-2-0");
    applyStatus(state, foe, foe, mirrorStatus, []);

    const { events } = act(state, attack);

    expect(arcaneHits(events)).toEqual([]);
  });

  it.each([
    ["an attack", undefined, true],
    ["a strike", thrust, true],
    ["a spell", bolt, false],
  ])(
    "given an ally with it, when %s is previewed, then more damage is shown: %s",
    (_, skill, more) => {
      const amount = (edged: boolean) => {
        const state = edgedTurn(edged, { offHand: undefined });
        const [ally, foe] = ["player-2-0", "enemy-2-0"].map((id) =>
          unit(state, id),
        );
        return previewDamage(ally!, foe!, skill)!.amount;
      };

      const added = amount(true) - amount(false);

      expect(added > 0).toBe(more);
    },
  );

  it.each([
    ["a fighter with a foe in reach", {}, true],
    ["a caster", { stats: { ...def("x").stats, magic: 50 } }, false],
    [
      "a fighter with no foe in reach",
      { weapon: { ...blade, depth: 0 } },
      false,
    ],
  ] as [string, Partial<CombatantDef>, boolean][])(
    "given %s, when the AI weighs it for them, then it is worth something: %s",
    (_, extra, worth) => {
      const state = turn(extra);
      const caster = unit(state, "player-2-2");

      const value = skillValue(state, caster, skillOf("arcane-edge"), ALLY);

      expect(value > 0).toBe(worth);
    },
  );
});

describe("Brittle Armour", () => {
  it("given a foe behind another, when its armour is made brittle, then its defence is halved and 10 less", () => {
    const state = turn({}, def("foe", { defence: 20 }));
    state.units.push({
      ...structuredClone(unit(state, "enemy-2-0")),
      id: "enemy-2-1",
      position: { col: 2, row: 1 },
    });

    const { state: after } = act(
      state,
      cast("brittle-armour", { ...FOE, row: 1 }),
    );

    const defence = (id: string) => effectiveStat(unit(after, id), "defence");
    expect([defence("enemy-2-0"), defence("enemy-2-1")]).toEqual([20, 0]);
  });

  it("given an unarmoured foe, when its armour is made brittle, then its defence is below 0 and blows on it hurt a quarter more", () => {
    const state = turn({ stats: { ...def("x").stats, attack: 100 } });
    const dealt = (s: BattleState, skill?: Skill) =>
      previewDamage(unit(s, "player-2-0"), unit(s, "enemy-2-0"), skill)!.amount;
    const pierce: Skill = {
      ...thrust,
      effect: { type: "strike", power: 1, armourPierce: 0.5 },
    };

    const { state: after } = act(state, cast("brittle-armour", FOE));

    expect(effectiveStat(unit(after, "enemy-2-0"), "defence")).toBe(-10);
    expect(dealt(after)).toBe(1.25 * dealt(state));
    expect(dealt(after, pierce)).toBe(dealt(after));
  });

  it("given a shield bearer made brittle below 0, when their slam's stagger is worked out, then it is 0", () => {
    const state = turn();
    const bearer = unit(state, "player-2-0");
    bearer.base.defence = 0;
    applyModifier(state, bearer, { ...slow, stat: "defence", less: 10 }, []);
    const slam = { type: "strike", power: 1, staggerPerDefence: 0.01 } as const;

    const share = strikeStagger(bearer, slam);

    expect(share).toBe(0);
  });

  it("given foes of no, light and heavy defence, when the AI weighs it, then heavier is worth more, and one already brittle nothing", () => {
    const value = (defence: number, already = false) => {
      const state = turn({}, def("foe", { defence }));
      if (already) {
        const brittle = { ...slow, name: "Brittle Armour" };
        applyModifier(state, unit(state, "enemy-2-0"), brittle, []);
      }
      const caster = unit(state, "player-2-2");
      return skillValue(state, caster, skillOf("brittle-armour"), FOE);
    };

    const [none, light, heavy, again] = [
      value(0),
      value(5),
      value(15),
      value(15, true),
    ];

    expect(light).toBeGreaterThan(none);
    expect(heavy).toBeGreaterThan(light);
    expect(again).toBeLessThanOrEqual(0);
  });
});

const frontBow: Weapon = { ...bow, name: "Bow" };

/** A turn with an ally holding `weapon` and a second foe behind the first. */
function covered(weapon: Weapon, stats = {}) {
  const ally = { ...def("ally", { attack: 100, ...stats }, weapon) };
  const state = turn(ally);
  state.units.push({
    ...structuredClone(unit(state, "enemy-2-0")),
    id: "enemy-2-1",
    position: { col: 2, row: 1 },
  });
  return state;
}

describe("True Flight", () => {
  it("given an archer with a foe behind cover, when it is cast on them, then they reach it and their shots deal x1.2", () => {
    const state = covered(frontBow);
    const reach = (s: BattleState) =>
      reachableTargets(s, unit(s, "player-2-0")).map((u) => u.id);
    const shot = (s: BattleState, skill?: Skill) =>
      previewDamage(unit(s, "player-2-0"), unit(s, "enemy-2-0"), skill)!.amount;

    const { state: after } = act(state, cast("true-flight", ALLY));

    expect([reach(state), reach(after)]).toEqual([
      ["enemy-2-0"],
      ["enemy-2-0", "enemy-2-1"],
    ]);
    expect(shot(after)).toBe(Math.round(1.2 * shot(state)));
    expect(shot(after, bolt)).toBe(shot(state, bolt));
  });

  it("given an ally with a melee weapon, when it is aimed at them, then it is refused", () => {
    const state = covered(blade);
    const caster = unit(state, "player-2-2");

    const refusal = validateSkill(state, caster, skillOf("true-flight"), ALLY);

    expect(refusal).toBe("ally holds no ranged weapon");
  });

  it("given an archer with a foe behind cover, one with none and a caster, when the AI weighs it, then it is worth most, less and nothing", () => {
    const value = (state: BattleState) =>
      skillValue(
        state,
        unit(state, "player-2-2"),
        skillOf("true-flight"),
        ALLY,
      );
    const open = covered(frontBow);
    open.units.pop();

    const [hidden, clear, caster] = [
      value(covered(frontBow)),
      value(open),
      value(covered(frontBow, { magic: 200 })),
    ];

    expect(hidden).toBeGreaterThan(clear);
    expect(clear).toBeGreaterThan(caster);
    expect(caster).toBeLessThanOrEqual(0);
  });
});

const linkStatus = (
  skillOf("soul-link").effect as { type: "status"; status: StatusDef }
).status;
const ME = "player-2-2";
const FRIEND = "player-2-0";

/** The ally linked to the Enchanter, each with 1000 HP. */
function linked() {
  const state = turn();
  const [caster, ally] = [unit(state, ME), unit(state, FRIEND)];
  for (const u of [caster, ally]) u.hp = u.base.maxHp = 1000;
  applyStatus(state, caster, ally, linkStatus, []);
  return { state, caster, ally };
}
const hit = { amount: 100, damageType: "slash", multiplier: 1 } as const;

describe("Soul Link", () => {
  it("given a linked ally, when a hit of 100 lands on them, then they take 60 and the Enchanter 40", () => {
    const { state, caster, ally } = linked();
    const events: BattleEvent[] = [];

    applyDamage(state, ally, hit, events);

    expect([ally.hp, caster.hp]).toEqual([940, 960]);
    expect(types(events)).toEqual(["damage", "shared", "damage"]);
  });

  it("given a linked and poisoned ally, when the poison ticks, then the Enchanter takes 40% of it", () => {
    const { state, caster, ally } = linked();
    applyStatus(state, unit(state, "enemy-2-0"), ally, poison, []);
    const { amount } = ally.statuses.find((s) => s.id === "poison")!;
    state.time += poison.interval;

    runDueTicks(state, []);

    const passed = Math.floor(amount * 0.4);
    expect(passed).toBeGreaterThan(0);
    expect([ally.hp, caster.hp]).toEqual([
      1000 - amount + passed,
      1000 - passed,
    ]);
  });

  it("given a linked ally on burning ground, when it burns, then the Enchanter takes 40% of it", () => {
    const { state, caster, ally } = linked();
    state.grounds.push({
      id: "fire",
      name: "Fire",
      casterId: "enemy-2-0",
      side: "player",
      row: 0,
      amount: 10,
      interval: 50,
      nextTickAt: state.time,
      ticksLeft: 1,
      damageType: "fire",
    });

    runGroundTicks(state, []);

    expect([ally.hp, caster.hp]).toEqual([994, 996]);
  });

  it.each([
    [
      "an execution",
      (s: BattleState, a: Unit) => applyDamage(s, a, hit, [], true),
    ],
    [
      "a hit once the Enchanter has fallen",
      (s: BattleState, a: Unit) => {
        unit(s, ME).hp = 0;
        applyDamage(s, a, hit, []);
      },
    ],
  ])(
    "given a linked ally, when %s lands on them, then they take it all",
    (_, land) => {
      const { state, ally } = linked();

      land(state, ally);

      expect(ally.hp).toBe(900);
    },
  );

  it("given two linked to each other, when one is hit, then the damage is passed on once", () => {
    const { state, caster, ally } = linked();
    applyStatus(state, ally, caster, linkStatus, []);

    applyDamage(state, ally, hit, []);

    expect([ally.hp, caster.hp]).toEqual([940, 960]);
  });

  it("given an Enchanter at 10 HP, when a hit on a linked ally passes on more, then the Enchanter is knocked out", () => {
    const { state, caster, ally } = linked();
    caster.hp = 10;
    const events: BattleEvent[] = [];

    applyDamage(state, ally, hit, events);

    expect(types(events)).toContain("knockedOut");
    expect(caster.hp).toBe(0);
  });

  it("given an Enchanter at 10 HP beside a linked ally, when an area spell hits both and the link fells them, then they fall once", () => {
    const foe = {
      ...def("foe", { speed: 60, magic: 100 }, bow),
      skills: [fan],
    };
    const { state } = advance(
      createBattle(
        {
          placements: [
            place(def("ally", {}, blade), "player", 1, 0),
            place(enchanter, "player", 2, 0),
            place(foe, "enemy", 2, 0, { control: "player" }),
          ],
        },
        1,
      ),
    );
    const caster = unit(state, "player-2-0");
    applyStatus(state, caster, unit(state, "player-1-0"), linkStatus, []);
    caster.hp = 10;

    const { events } = act(state, cast("fan", ALLY));

    const falls = events.filter(
      (e) => e.type === "knockedOut" && e.unitId === caster.id,
    );
    expect(falls).toHaveLength(1);
  });

  it("given a hurt ally and a healthy one, when the AI weighs a link, then only the hurt one is worth it", () => {
    const value = (hp: number) => {
      const state = turn();
      unit(state, FRIEND).hp = hp;
      return skillValue(state, unit(state, ME), skillOf("soul-link"), ALLY);
    };

    const [hurt, healthy] = [value(20), value(100)];

    expect(hurt).toBeGreaterThan(0);
    expect(healthy).toBeLessThanOrEqual(0);
  });
});

describe("the Enchanter's words", () => {
  it.each([
    ["summon-magic-blade", "summons a Magic Blade, attack = magic ×2"],
    ["reinforce-armour", "worn armour's defence ×2.5 (at least +6) for 150"],
    ["mirror-image", "an illusion takes the next single-target hit"],
    ["unravel", "per harmful effect, up to ×2.5, ending them"],
    ["prolong", "last 50% longer"],
    ["brittle-armour", "defence ×0.5, then −10, for 150"],
    ["soul-link", "the caster takes 40% of its damage instead for 240"],
    ["true-flight", "ranged weapon hits ignore cover and deal ×1.2 for 240"],
    ["arcane-edge", "weapon hits deal arcane damage besides, magic ×0.5"],
  ])("given %s, when it is summed up, then it says %j", (id, words) => {
    const summary = effectSummary(skillOf(id));

    expect(summary).toContain(words);
  });

  it.each([
    [
      { type: "mirrored", unitId: "player-2-0", byId: "enemy-2-0" },
      "foe strikes an illusion of ally",
    ],
    [
      { type: "prolonged", unitId: "player-2-0", byId: "enemy-2-0" },
      "The effects on ally will last longer",
    ],
    [
      {
        type: "statusRemoved",
        unitId: "player-2-0",
        statusId: "slow",
        name: "Slow",
        unravelled: true,
      },
      "Slow on ally unravels",
    ],
  ] as [BattleEvent, string][])(
    "given the event %j, when it is described, then it reads %j",
    (event, words) => {
      const text = describeEvent(turn(), event);

      expect(text).toBe(words);
    },
  );
});
