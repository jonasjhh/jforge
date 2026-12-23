import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { skillValue } from "@jforge/battle/engine/aiSkills.ts";
import { reachableTargets } from "@jforge/battle/engine/reach.ts";
import { catalogue } from "@jforge/content/catalogue";
import { creatureOf, effectSummary } from "@jforge/rules/core";
import type {
  BattleState,
  CombatantDef,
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

/** The state after `count` Sprites, one a turn, along the front row. */
function withSprites(count: number): BattleState {
  let state = turn();
  for (let col = 0; col < count; col++) {
    const cell = { side: "player", col, row: 0 } as const;
    const command = { type: "skill", skillId: summonSprite.id, cell } as const;
    state = advance(act(state, command).state).state;
  }
  return state;
}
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

    expect(summary).toBe("summons a Sprite, up to 3, attack = magic ×0.6");
  });
});
