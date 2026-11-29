import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import {
  act,
  advance,
  createBattle,
  validateCommand,
} from "@jforge/battle/engine/battle.ts";
import { previewDamage } from "@jforge/battle/engine/preview.ts";
import type {
  BattleState,
  Cell,
  CombatantDef,
  Placement,
  Skill,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const skill = (id: string): Skill =>
  catalogue().skills.find((s) => s.id === id)!;
const arcSlash = skill("arc-slash");
const fireShield = skill("fire-shield");
const blinkStrike = skill("blink-strike");

/** A fast melee Spellblade with its skills and plenty of MP. */
const blade: CombatantDef = {
  ...def(
    "blade",
    { maxHp: 200, maxMp: 100, attack: 30, magic: 30, speed: 50 },
    {
      id: "sword",
      name: "Sword",
      columns: 1,
      depth: 1,
      damageType: "slash",
      kind: "melee",
    },
  ),
  skills: [arcSlash, fireShield, blinkStrike],
};

/** A slow, sturdy foe that won't act first. */
const foe = (id: string, hp = 1_000) =>
  def(id, { maxHp: hp, speed: 1, attack: 0 });

/** The blade at (`col`, `row`), its turn ready, with `others` around. */
function bladeTurn(others: Placement[], col = 2, row = 0): BattleState {
  return advance(
    createBattle(
      { placements: [place(blade, "player", col, row), ...others] },
      4,
    ),
  ).state;
}

const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});
const use = (s: BattleState, id: string, cell: Cell) =>
  act(s, { type: "skill", skillId: id, cell }).state;

describe("Arc Slash", () => {
  it("given two foes beside the target, when the blade uses Arc Slash, then the one with less HP takes the jump and the other nothing", () => {
    const state = bladeTurn([
      place(foe("target"), "enemy", 2, 0),
      place(foe("sturdy"), "enemy", 1, 0),
      place(foe("weak"), "enemy", 3, 1),
    ]);
    unit(state, "enemy-3-1").hp = 500;

    const after = use(state, arcSlash.id, enemyCell(2, 0));

    expect(unit(after, "enemy-2-0").hp).toBeLessThan(1_000);
    expect(unit(after, "enemy-3-1").hp).toBeLessThan(500);
    expect(unit(after, "enemy-1-0").hp).toBe(1_000);
  });

  it("given a foe diagonally behind the target, when the blade uses Arc Slash, then the jump deals about half the main hit", () => {
    const state = bladeTurn([
      place(foe("target"), "enemy", 2, 0),
      place(foe("behind"), "enemy", 3, 1),
    ]);
    const expected = previewDamage(
      unit(state, "player-2-0"),
      unit(state, "enemy-3-1"),
      arcSlash,
    )!.amount;

    const after = use(state, arcSlash.id, enemyCell(2, 0));

    const jump = 1_000 - unit(after, "enemy-3-1").hp;
    expect(jump).toBeGreaterThan(expected * 0.5 * 0.85);
    expect(jump).toBeLessThan(expected * 0.5 * 1.15);
  });

  it("given no foe around the target, when the blade uses Arc Slash, then only the target is hurt", () => {
    const state = bladeTurn([
      place(foe("target"), "enemy", 2, 0),
      place(foe("far"), "enemy", 4, 2),
    ]);

    const after = use(state, arcSlash.id, enemyCell(2, 0));

    expect(unit(after, "enemy-4-2").hp).toBe(1_000);
  });
});

describe("Fire Shield", () => {
  /** A melee foe fast enough to act right after the blade. */
  const brute = def(
    "brute",
    { maxHp: 1_000, attack: 20, speed: 40 },
    {
      id: "club",
      name: "Club",
      columns: 1,
      depth: 1,
      damageType: "blunt",
      kind: "melee",
    },
  );

  it("given the blade, when it raises Fire Shield, then its defence rises x1.3 for 300 game time", () => {
    const state = bladeTurn([place(foe("a"), "enemy", 2, 0)]);

    const after = use(state, fireShield.id, { side: "player", col: 2, row: 0 });

    const status = unit(after, "player-2-0").statuses.find(
      (s) => s.effect === "flameShield",
    );
    expect(status?.defence).toBe(1.3);
    expect(status?.interval).toBe(300);
  });

  it("given a shielded blade, when a melee foe attacks it, then the foe takes 0.4 x the blade's magic in fire", () => {
    const state = bladeTurn([place(brute, "enemy", 2, 0)]);
    const shielded = use(state, fireShield.id, {
      side: "player",
      col: 2,
      row: 0,
    });

    const after = advance(shielded).state;

    expect(unit(after, "enemy-2-0").hp).toBe(1_000 - 12);
  });

  it("given a shielded blade, when a ranged foe attacks it, then the foe isn't burnt", () => {
    const archer = {
      ...brute,
      weapon: { ...brute.weapon, kind: "ranged" as const },
    };
    const state = bladeTurn([place(archer, "enemy", 2, 0)]);
    const shielded = use(state, fireShield.id, {
      side: "player",
      col: 2,
      row: 0,
    });

    const after = advance(shielded).state;

    expect(unit(after, "enemy-2-0").hp).toBe(1_000);
  });
});

describe("Blink Strike", () => {
  it("given a foe behind another, when the blade blinks at it from the back row, then it lands in its front row in that column and hurts the covered foe", () => {
    const state = bladeTurn(
      [place(foe("front"), "enemy", 3, 0), place(foe("back"), "enemy", 3, 2)],
      1,
      2,
    );

    const after = use(state, blinkStrike.id, enemyCell(3, 2));

    expect(unit(after, "player-1-2").position).toEqual({ col: 3, row: 0 });
    expect(unit(after, "enemy-3-2").hp).toBeLessThan(1_000);
    expect(unit(after, "enemy-3-0").hp).toBe(1_000);
  });

  it("given an ally in the front-row cell of the foe's column, when the blade tries to blink there, then it may not", () => {
    const state = bladeTurn(
      [place(foe("ally"), "player", 3, 0), place(foe("a"), "enemy", 3, 0)],
      1,
      1,
    );

    const problem = validateCommand(state, unit(state, "player-1-1"), {
      type: "skill",
      skillId: blinkStrike.id,
      cell: enemyCell(3, 0),
    });

    expect(problem).toBe("The front-row cell in that column is taken");
  });
});
