import { describe, expect, it } from "vitest";
import { catalogue } from "@jforge/content/catalogue";
import { act, advance, createBattle } from "@jforge/battle/engine/battle.ts";
import type {
  BattleState,
  Cell,
  CombatantDef,
  Placement,
  Skill,
  Weapon,
} from "@jforge/battle/engine/types.ts";
import { def, place } from "./helpers";

const library = catalogue();
const skill = (id: string): Skill => library.skills.find((s) => s.id === id)!;
const freezingStrike = skill("freezing-strike");
const frostArmour = skill("frost-armour");
const frostNova = skill("frost-nova");
const blade = library.archetypes.find(
  (a) => a.id === "class-frostguard",
)!.weapon;

/** A fast Frostguard with its skills, plenty of MP and `magic`. */
const guard = (magic: number): CombatantDef => ({
  ...def(
    "guard",
    { maxHp: 1_000, maxMp: 100, attack: 30, magic, speed: 50 },
    blade,
  ),
  skills: [freezingStrike, frostArmour, frostNova],
});

/** A slow, harmless unit. */
const dummy = (id: string) =>
  def(id, { maxHp: 1_000, speed: 1, attack: 0, defence: 10 });

const club: Weapon = {
  id: "club",
  name: "Club",
  columns: 1,
  depth: 1,
  damageType: "blunt",
  kind: "melee",
};

/** A melee foe fast enough to act right after the Frostguard. */
const brute = (attack: number) =>
  def("brute", { maxHp: 1_000, attack, speed: 40 }, club);

/** The Frostguard at player (2, 0) with `magic`, its turn ready. */
function guardTurn(others: Placement[], magic = 20): BattleState {
  return advance(
    createBattle(
      { placements: [place(guard(magic), "player", 2, 0), ...others] },
      4,
    ),
  ).state;
}

const GUARD = "player-2-0";
const SELF: Cell = { side: "player", col: 2, row: 0 };
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const enemyCell = (col: number, row: number): Cell => ({
  side: "enemy",
  col,
  row,
});
const use = (s: BattleState, skillId: string, cell: Cell) =>
  act(s, { type: "skill", skillId, cell }).state;
const chilled = (s: BattleState, id: string) =>
  unit(s, id).modifiers.some((m) => m.source === "Chilled");
const armourOn = (s: BattleState, id: string) =>
  unit(s, id).statuses.find((st) => st.effect === "frostArmour");

describe("Freezing Strike", () => {
  it("given a foe, when the Frostguard strikes it, then it is hurt and chilled", () => {
    const state = guardTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const after = use(state, freezingStrike.id, enemyCell(2, 0));

    expect(unit(after, "enemy-2-0").hp).toBeLessThan(1_000);
    expect(chilled(after, "enemy-2-0")).toBe(true);
  });
});

describe("Frost Armour", () => {
  it("given a Frostguard with 20 magic, when it raises Frost Armour, then it shields 50 with defence x1.3", () => {
    const state = guardTurn([place(dummy("foe"), "enemy", 2, 0)]);

    const after = use(state, frostArmour.id, SELF);

    expect(armourOn(after, GUARD)).toMatchObject({
      amount: 50,
      defence: 1.3,
    });
  });

  it("given an armoured Frostguard, when a melee foe hits it, then the armour soaks the blow and chills the foe", () => {
    const state = guardTurn([place(brute(20), "enemy", 2, 0)], 100);
    const armoured = use(state, frostArmour.id, SELF);

    const after = advance(armoured).state;

    expect(unit(after, GUARD).hp).toBe(1_000);
    expect(armourOn(after, GUARD)!.amount).toBeLessThan(250);
    expect(chilled(after, "enemy-2-0")).toBe(true);
  });

  it("given an armoured Frostguard, when a melee blow spends the shield, then the whole armour shatters and the foe is still chilled", () => {
    const state = guardTurn([place(brute(200), "enemy", 2, 0)], 4);
    const armoured = use(state, frostArmour.id, SELF);

    const after = advance(armoured).state;

    expect(unit(after, GUARD).hp).toBeLessThan(1_000);
    expect(armourOn(after, GUARD)).toBeUndefined();
    expect(chilled(after, "enemy-2-0")).toBe(true);
  });

  it("given an armoured Frostguard, when a ranged foe hits it, then the foe isn't chilled", () => {
    const archer = {
      ...brute(20),
      weapon: { ...club, kind: "ranged" as const },
    };
    const state = guardTurn([place(archer, "enemy", 2, 0)], 100);
    const armoured = use(state, frostArmour.id, SELF);

    const after = advance(armoured).state;

    expect(chilled(after, "enemy-2-0")).toBe(false);
  });
});

describe("Frost Nova", () => {
  it("given foes in the front and back rows, when the Frostguard casts Frost Nova, then only the front row takes cold", () => {
    const state = guardTurn([
      place(dummy("front-a"), "enemy", 1, 0),
      place(dummy("front-b"), "enemy", 3, 0),
      place(dummy("back"), "enemy", 2, 2),
    ]);

    const after = use(state, frostNova.id, enemyCell(1, 0));

    expect(unit(after, "enemy-1-0").hp).toBeLessThan(1_000);
    expect(unit(after, "enemy-3-0").hp).toBeLessThan(1_000);
    expect(unit(after, "enemy-2-2").hp).toBe(1_000);
  });
});
