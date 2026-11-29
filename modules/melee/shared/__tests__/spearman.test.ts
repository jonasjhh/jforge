import { describe, expect, it } from "vitest";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import { closeRanksValue } from "@jforge/battle/engine/aiStatusValues.ts";
import { landHit } from "@jforge/battle/engine/closeRanks.ts";
import { resolveMove } from "@jforge/battle/engine/move.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import { healAmount } from "@jforge/battle/engine/skills.ts";
import { spearWallFactor } from "@jforge/battle/engine/spearWall.ts";
import { applyStatus } from "@jforge/battle/engine/status.ts";
import { GAUGE_FULL } from "@jforge/battle/engine/timeline.ts";
import { catalogue } from "@jforge/content/catalogue";
import { creatureOf } from "@jforge/rules/core";
import type {
  BattleEvent,
  BattleState,
  CombatantDef,
  Placement,
  Skill,
  StatusDef,
  Unit,
  Weapon,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

/** The catalogue's Spearman, which melee doesn't field, to try its skills. */
const spearman = creatureOf(catalogue(), "class-spearman")! as CombatantDef;
const skillOf = (id: string) => spearman.skills!.find((s) => s.id === id)!;
const thrust = skillOf("thrust");
const statusOf = (skill: Skill) =>
  (skill.effect as { type: "status"; status: StatusDef }).status;

const claws: Weapon = {
  id: "claws",
  name: "Claws",
  columns: "any",
  depth: "any",
  damageType: "slash",
  kind: "melee",
};

const unit = (s: BattleState, id: string): Unit =>
  s.units.find((u) => u.id === id)!;

/** The Spearman at the front of column 2, with `others` around it. */
function battle(...others: Placement[]): BattleState {
  return createBattle(
    {
      placements: [
        place(spearman, "player", 2, 0),
        ...others,
        // Far off in a back corner, so it touches nothing.
        place(def("bystander"), "enemy", 0, 2),
      ],
    },
    1,
  );
}

/** `state` with the Spearman's `skill` status on it. */
function withStatus(state: BattleState, skill: Skill): BattleState {
  const bearer = unit(state, "player-2-0");
  applyStatus(state, bearer, bearer, statusOf(skill), []);
  return state;
}

describe("Thrust", () => {
  it("given the Spearman in the middle row, when it previews a Thrust, then it hits as hard as from the front", () => {
    const foe = place(def("foe", { defence: 10 }), "enemy", 2, 0);
    const front = battle(foe);
    const middle = createBattle(
      { placements: [place(spearman, "player", 2, 1), foe] },
      1,
    );

    const fromFront = previewDamage(
      unit(front, "player-2-0"),
      unit(front, "enemy-2-0"),
      thrust,
    );
    const fromMiddle = previewDamage(
      unit(middle, "player-2-1"),
      unit(middle, "enemy-2-0"),
      thrust,
    );

    expect(fromMiddle?.amount).toBe(fromFront?.amount);
  });
});

describe("Spear Wall", () => {
  const wall = skillOf("spear-wall");

  it.each([
    ["steps into the middle row it faces", 3, 2, { col: 3, row: 1 }, true],
    ["steps within the back row", 3, 2, { col: 2, row: 2 }, false],
    ["steps into a column it doesn't face", 4, 2, { col: 4, row: 1 }, false],
  ] as const)(
    "given a Spear Wall, when a foe %s, then it is speared: %s",
    (_, col, row, to, speared) => {
      const state = withStatus(
        battle(place(def("foe", {}, claws), "enemy", col, row)),
        wall,
      );
      const foe = unit(state, `enemy-${col}-${row}`);
      const events: BattleEvent[] = [];

      resolveMove(state, foe, to, events);

      expect(events.some((e) => e.type === "speared")).toBe(speared);
      expect(foe.hp < foe.base.maxHp).toBe(speared);
    },
  );

  it("given a Spear Wall, when a hidden foe steps into its reach, then it slips past", () => {
    const state = withStatus(
      battle(place(def("foe", {}, claws), "enemy", 2, 2)),
      wall,
    );
    const foe = unit(state, "enemy-2-2");
    foe.statuses.push({
      id: "stealth",
      name: "Stealth",
      effect: "stealth",
      harmful: false,
      amount: 0,
      interval: 150,
      nextTickAt: 150,
      ticksLeft: 1,
      sourceId: foe.id,
    });
    const events: BattleEvent[] = [];

    resolveMove(state, foe, { col: 2, row: 1 }, events);

    expect(events.some((e) => e.type === "speared")).toBe(false);
  });

  it.each([
    ["a melee foe in the front row", claws, 0, 0.75],
    ["a melee foe in the middle row", claws, 1, 1],
    ["a ranged foe in the front row", { ...claws, kind: "ranged" }, 0, 1],
  ] as const)(
    "given a Spear Wall, when %s hits an ally in its row, then the damage is x%s",
    (_, weapon, row, factor) => {
      const state = withStatus(
        battle(
          place(def("ally"), "player", 3, 0),
          place(def("foe", {}, weapon as Weapon), "enemy", 1, row),
        ),
        wall,
      );

      const taken = spearWallFactor(
        state,
        unit(state, `enemy-1-${row}`),
        unit(state, "player-3-0"),
      );

      expect(taken).toBe(factor);
    },
  );
});

describe("Close Ranks", () => {
  const ranks = skillOf("close-ranks");
  const hit = { amount: 40, damageType: "slash" as const, multiplier: 1 };

  it.each([
    ["a melee foe", claws, 20, 20],
    ["a ranged foe", { ...claws, kind: "ranged" as const }, 40, 0],
  ])(
    "given Close Ranks, when %s hits the ally beside the Spearman, then the ally loses %s and the Spearman %s",
    (_, weapon, allyLoss, spearmanLoss) => {
      const state = withStatus(
        battle(
          place(def("ally"), "player", 3, 0),
          place(def("foe", {}, weapon), "enemy", 2, 0),
        ),
        ranks,
      );
      const ally = unit(state, "player-3-0");
      const bearer = unit(state, "player-2-0");
      const bearerHp = bearer.hp;

      landHit(state, unit(state, "enemy-2-0"), ally, hit, []);

      expect(ally.base.maxHp - ally.hp).toBe(allyLoss);
      expect(bearerHp - bearer.hp).toBe(spearmanLoss);
    },
  );

  it("given the Spearman with no ally beside it, when the AI weighs Close Ranks, then it is worth nothing", () => {
    const state = battle(place(def("ally"), "player", 4, 0));

    const worth = closeRanksValue(state, unit(state, "player-2-0"));

    expect(worth).toBe(0);
  });
});

describe("Rally", () => {
  it("given an ally beside the Spearman and one further off, when it rallies, then only the one beside it gains a fifth of a turn", () => {
    const fast = { ...spearman, stats: { ...spearman.stats, speed: 50 } };
    const ready = advance(
      createBattle(
        {
          placements: [
            place(fast, "player", 2, 0),
            place(def("near", { speed: 1 }), "player", 3, 0),
            place(def("far", { speed: 1 }), "player", 4, 0),
            place(def("foe", { speed: 1 }), "enemy", 2, 0),
          ],
        },
        1,
      ),
    ).state;

    const after = act(ready, {
      type: "skill",
      skillId: "rally",
      cell: { side: "player", col: 2, row: 0 },
    }).state;

    const gained =
      unit(after, "player-3-0").gauge - unit(after, "player-4-0").gauge;
    expect(gained).toBeCloseTo(0.2 * GAUGE_FULL);
  });

  it("given a rallied ally, when it is healed, then it receives x1.25", () => {
    const state = battle(place(def("ally"), "player", 3, 0));
    const caster = unit(state, "player-2-0");
    const ally = unit(state, "player-3-0");
    const heal = { type: "heal", power: 0.2, of: "maxHp" } as const;
    const plain = healAmount(caster, ally, heal);

    applyStatus(state, caster, ally, statusOf(skillOf("rally")), []);
    const rallied = healAmount(caster, ally, heal);

    expect([plain, rallied]).toEqual([20, 25]);
  });
});
