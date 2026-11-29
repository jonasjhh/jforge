import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import { skillVictims } from "@jforge/battle/engine/skillAim.ts";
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
const huntersMark = skill("hunters-mark");
const piercingArrow = skill("piercing-arrow");
const releaseFalcon = skill("release-falcon");

const bow: Weapon = {
  id: "bow",
  name: "Bow",
  columns: "any",
  depth: 1,
  damageType: "pierce",
  kind: "ranged",
};

/** A fast Ranger with its skills and plenty of MP. */
const ranger: CombatantDef = {
  ...def("ranger", { maxHp: 200, maxMp: 100, attack: 30, speed: 50 }, bow),
  skills: [huntersMark, piercingArrow, releaseFalcon],
};

/** A slow, sturdy foe that won't act first. */
const foe = (id: string) => def(id, { maxHp: 1_000, speed: 1, attack: 0 });

/** The Ranger in the back row of column 2, its turn ready. */
function rangerTurn(others: Placement[]): BattleState {
  return advance(
    createBattle({ placements: [place(ranger, "player", 2, 2), ...others] }, 4),
  ).state;
}

const RANGER = "player-2-2";
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});

describe("Piercing Arrow", () => {
  it("given a full enemy column and a foe beside it, when the Ranger shoots its front, then the arrow hits the whole column and nobody beside it", () => {
    const state = rangerTurn([
      place(foe("front"), "enemy", 3, 0),
      place(foe("middle"), "enemy", 3, 1),
      place(foe("back"), "enemy", 3, 2),
      place(foe("beside"), "enemy", 4, 0),
    ]);

    const victims = skillVictims(
      state,
      unit(state, RANGER),
      piercingArrow,
      enemyCell(3, 0),
    );

    expect(victims.map((v) => v.id).sort()).toEqual([
      "enemy-3-0",
      "enemy-3-1",
      "enemy-3-2",
    ]);
  });
});

describe("Hunter's Mark", () => {
  it("given a foe behind another, when the Ranger marks it, then it may, cover or not", () => {
    const state = rangerTurn([
      place(foe("front"), "enemy", 3, 0),
      place(foe("back"), "enemy", 3, 2),
    ]);

    const problem = validateCommand(state, unit(state, RANGER), {
      type: "skill",
      skillId: huntersMark.id,
      cell: enemyCell(3, 2),
    });

    expect(problem).toBeNull();
  });

  it("given a marked foe, when the Ranger's shot at it is previewed, then it takes x1.5", () => {
    const state = rangerTurn([place(foe("a"), "enemy", 2, 0)]);
    const before = previewDamage(
      unit(state, RANGER),
      unit(state, "enemy-2-0"),
    )!.amount;

    const marked = act(state, {
      type: "skill",
      skillId: huntersMark.id,
      cell: enemyCell(2, 0),
    }).state;

    const after = previewDamage(
      unit(marked, RANGER),
      unit(marked, "enemy-2-0"),
    )!.amount;
    expect(after / before).toBeCloseTo(1.5, 1);
  });
});

describe("the Falcon", () => {
  it("given the Ranger, when it calls its Falcon, then a flying Falcon stands in the aimed cell", () => {
    const state = rangerTurn([place(foe("a"), "enemy", 2, 0)]);

    const after = act(state, {
      type: "skill",
      skillId: releaseFalcon.id,
      cell: { side: "player", col: 0, row: 1 },
    }).state;

    const falcon = after.units.find((u) => u.defId === "falcon");
    expect(falcon?.position).toEqual({ col: 0, row: 1 });
    expect(falcon?.weapon.flying).toBe(true);
  });

  it("given a Falcon in the back row, when its strike on a back-row foe is previewed, then it is as strong as from the front onto the front", () => {
    const talons =
      releaseFalcon.effect.type === "summon" &&
      releaseFalcon.effect.creature.weapon;
    const bird = def("bird", { attack: 22, speed: 1 }, talons as Weapon);
    const back = rangerTurn([
      place(bird, "player", 0, 2),
      place(foe("a"), "enemy", 0, 2),
    ]);
    const front = rangerTurn([
      place(bird, "player", 0, 0),
      place(foe("a"), "enemy", 0, 0),
    ]);

    const fromBack = previewDamage(
      unit(back, "player-0-2"),
      unit(back, "enemy-0-2"),
    )!.amount;
    const fromFront = previewDamage(
      unit(front, "player-0-0"),
      unit(front, "enemy-0-0"),
    )!.amount;

    expect(fromBack).toBe(fromFront);
  });

  it("given a Falcon in the back row, when a melee foe's blow on it is previewed, then the back row doesn't soften it", () => {
    const talons =
      releaseFalcon.effect.type === "summon" &&
      releaseFalcon.effect.creature.weapon;
    const bird = def("bird", { maxHp: 100, speed: 1 }, talons as Weapon);
    const brute = def(
      "brute",
      { attack: 20, speed: 1 },
      {
        ...bow,
        kind: "melee",
        columns: 1,
      },
    );
    const flying = rangerTurn([
      place(bird, "player", 0, 2),
      place(brute, "enemy", 0, 0),
    ]);
    const grounded = rangerTurn([
      place(def("bird", { maxHp: 100, speed: 1 }), "player", 0, 0),
      place(brute, "enemy", 0, 0),
    ]);

    const onFlying = previewDamage(
      unit(flying, "enemy-0-0"),
      unit(flying, "player-0-2"),
    )!.amount;
    const onFront = previewDamage(
      unit(grounded, "enemy-0-0"),
      unit(grounded, "player-0-0"),
    )!.amount;

    expect(onFlying).toBe(onFront);
  });
});
