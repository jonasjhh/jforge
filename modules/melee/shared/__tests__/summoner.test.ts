import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import {
  attackTargets,
  reachableTargets,
} from "@jforge/battle/engine/reach.ts";
import { GAUGE_FULL } from "@jforge/battle/engine/timeline.ts";
import { catalogue } from "@jforge/content/catalogue";
import { creatureOf, effectSummary } from "@jforge/rules/core";
import type {
  BattleState,
  CombatantDef,
  Skill,
  Unit,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

/** The catalogue's Summoner, which no game fields yet, to try its skills. */
const summoner = creatureOf(catalogue(), "class-summoner")! as CombatantDef;
const summonSprite = summoner.skills!.find((s) => s.id === "summon-sprite")!;

/** The Summoner at player 2,2, far faster than its foes, about to act. */
function turn(): BattleState {
  const fast = { ...summoner, stats: { ...summoner.stats, speed: 500 } };
  const slow = def("foe", { speed: 1 });
  return advance(
    createBattle(
      {
        placements: [
          place(fast, "player", 2, 2),
          place(slow, "enemy", 0, 0),
          place(slow, "enemy", 0, 1),
          place(slow, "enemy", 4, 0),
        ],
      },
      1,
    ),
  ).state;
}

const summonDryad = summoner.skills!.find((s) => s.id === "summon-dryad")!;
const summonTreant = summoner.skills!.find((s) => s.id === "summon-treant")!;

/** The state after `skills`, one a turn, along the front row. */
function withSummons(...skills: Skill[]): BattleState {
  let state = turn();
  skills.forEach((skill, col) => {
    const cell = { side: "player", col, row: 0 } as const;
    const command = { type: "skill", skillId: skill.id, cell } as const;
    state = advance(act(state, command).state).state;
  });
  return state;
}
const names = (s: BattleState) =>
  s.units.filter((u) => u.summonedBy && !u.vanished).map((u) => u.name);

/** The state after `count` Sprites. */
const withSprites = (count: number) =>
  withSummons(...Array<Skill>(count).fill(summonSprite));
const sprites = (s: BattleState): Unit[] =>
  s.units.filter((u) => u.name === "Sprite" && !u.vanished);

describe("Summon Sprite", () => {
  it("given an empty cell, when the Summoner casts it, then a frail Sprite with x0.6 of its magic as attack stands there", () => {
    const state = withSprites(1);

    const [sprite] = sprites(state);

    expect(sprite?.position).toEqual({ col: 0, row: 0 });
    expect(sprite?.base.attack).toBe(Math.round(summoner.stats.magic * 0.6));
    expect(sprite?.base.maxHp).toBeLessThan(summoner.stats.maxHp / 4);
  });

  it.each([
    [2, [0, 1]],
    [3, [0, 1, 2]],
    [4, [1, 2, 3]],
  ])(
    "given %i Sprites summoned in turn, when the field is looked at, then those in columns %j stand",
    (count, expected) => {
      const state = withSprites(count);

      const columns = sprites(state).map((u) => u.position.col);

      expect(columns).toEqual(expected);
    },
  );

  it("given a Sprite, when its targets are listed, then it reaches the front-most foe of any column", () => {
    const state = withSprites(1);

    const targets = reachableTargets(state, sprites(state)[0]!);

    expect(targets.map((u) => u.id)).toEqual(["enemy-0-0", "enemy-4-0"]);
  });

  it("given two Sprites and then three, when the AI weighs another, then only the third is worth it", () => {
    const value = (count: number) => {
      const state = withSprites(count);
      const caster = state.units.find((u) => u.id === "player-2-2")!;
      const cell = { side: "player", col: 4, row: 0 } as const;
      return skillValue(state, caster, summonSprite, cell);
    };

    const [third, fourth] = [value(2), value(3)];

    expect(third).toBeGreaterThan(0);
    expect(fourth).toBeLessThanOrEqual(0);
  });

  it("given the skill, when it is summed up, then it says how many and how strong", () => {
    const summary = effectSummary(summonSprite);

    expect(summary).toBe(
      "summons a Sprite, 3 creatures in all, attack = magic ×0.6",
    );
  });
});

describe("Summon Treant", () => {
  it("given a Treant beside the Summoner's Sprite, when a foe's targets are listed, then it must pick the Treant", () => {
    const state = withSummons(summonSprite, summonTreant);
    const foe = state.units.find((u) => u.id === "enemy-0-0")!;

    const targets = attackTargets(state, foe);

    expect(targets.map((u) => u.name)).toEqual(["Treant"]);
  });

  it.each([
    [
      "two Sprites and a Treant",
      ["Sprite", "Sprite", "Treant"],
      ["Sprite", "Sprite", "Treant"],
    ],
    [
      "a Treant and three Sprites",
      ["Treant", "Sprite", "Sprite", "Sprite"],
      ["Sprite", "Sprite", "Sprite"],
    ],
    [
      "three Sprites and a Treant",
      ["Sprite", "Sprite", "Sprite", "Treant"],
      ["Sprite", "Sprite", "Treant"],
    ],
  ])(
    "given %s summoned in turn, when the field is looked at, then the last three stand",
    (_, order, expected) => {
      const skills = order.map((n) =>
        n === "Treant" ? summonTreant : summonSprite,
      );

      const state = withSummons(...skills);

      expect(names(state)).toEqual(expected);
    },
  );

  it("given no Treant and then one, when the AI weighs summoning one, then only the first is worth it, and a Sprite still is", () => {
    const value = (state: BattleState, skill: Skill) =>
      skillValue(
        state,
        state.units.find((u) => u.id === "player-2-2")!,
        skill,
        { side: "player", col: 4, row: 0 },
      );

    const none = turn();
    const one = withSummons(summonTreant);

    expect(value(none, summonTreant)).toBeGreaterThan(0);
    expect(value(one, summonTreant)).toBeLessThanOrEqual(0);
    expect(value(one, summonSprite)).toBeGreaterThan(0);
  });

  it("given the skill, when it is summed up, then it says that it taunts", () => {
    const summary = effectSummary(summonTreant);

    expect(summary).toBe("summons a Treant, 3 creatures in all, taunts");
  });
});

describe("Summon Dryad", () => {
  it("given a hurt ally, when the Dryad's Dewdrop is used on them, then they regain x0.6 of the Summoner's magic for no MP", () => {
    const state = withSummons(summonDryad);
    const dryad = state.units.find((u) => u.name === "Dryad")!;
    const caster = state.units.find((u) => u.id === "player-2-2")!;
    caster.hp = 10;
    dryad.gauge = GAUGE_FULL;
    state.ready = [dryad.id];
    state.phase = { kind: "awaitingCommand", unitId: dryad.id };
    const cell = { side: "player", col: 2, row: 2 } as const;

    const { state: after } = act(state, {
      type: "skill",
      skillId: "dewdrop",
      cell,
    });

    const healed = after.units.find((u) => u.id === "player-2-2")!;
    expect(healed.hp).toBe(10 + Math.round(summoner.stats.magic * 0.6));
    expect(after.units.find((u) => u.id === dryad.id)!.mp).toBe(dryad.mp);
  });

  it("given a party unhurt, one badly hurt and one with a Dryad, when the AI weighs summoning one, then it is worth most to the hurt and nothing to the last", () => {
    const value = (state: BattleState, hp = summoner.stats.maxHp) => {
      const caster = state.units.find((u) => u.id === "player-2-2")!;
      caster.hp = hp;
      const cell = { side: "player", col: 4, row: 0 } as const;
      return skillValue(state, caster, summonDryad, cell);
    };

    const [unhurt, hurt, again] = [
      value(turn()),
      value(turn(), 10),
      value(withSummons(summonDryad), 10),
    ];

    expect(hurt).toBeGreaterThan(unhurt);
    expect(again).toBeLessThanOrEqual(0);
  });

  it("given the skill, when it is summed up, then it says where its magic comes from", () => {
    const summary = effectSummary(summonDryad);

    expect(summary).toBe(
      "summons a Dryad, 3 creatures in all, magic = magic ×0.6",
    );
  });
});
