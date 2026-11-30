import { describe, expect, it } from "vitest";
import type { Skill } from "@jforge/rules/core";
import { createFight } from "../fight";
import { GAME_TIME_PER_TICK, type Fight, type Fighter } from "../fighter";
import { tryCast } from "../fightSkills";
import { distance } from "../hex";
import type { UnitDef } from "../types";
import { at, bow, skill, unit } from "./fighters";

// A caster at (3, 6) with a bow; (3, 4) is two hexes ahead of it, (3, 3)
// right behind that and (4, 4) beside it; (3, 5) is between them.

const CASTER = { col: 3, row: 6 };
const AHEAD = { col: 3, row: 4 };
const BEHIND = { col: 3, row: 3 };
const BESIDE = { col: 4, row: 4 };
const BETWEEN = { col: 3, row: 5 };

const still = (id: string, more: Partial<UnitDef> = {}) =>
  unit({ id, stats: { ...unit().stats, speed: 0 }, ...more });

/** A fight with the caster first, holding `s` and the mana for it. */
const fightWith = (
  s: Skill,
  others: Parameters<typeof at>[],
  caster: Partial<UnitDef> = {},
): Fight => {
  const fight = createFight(
    [
      at(
        unit({ id: "c", weapon: bow, skills: [s], ...caster }),
        "player",
        CASTER,
      ),
      ...others.map((o) => at(...o)),
    ],
    1,
  );
  fight.fighters[0]!.mana = 1000;
  return fight;
};
const named = (fight: Fight, id: string): Fighter =>
  fight.fighters.find((f) => f.def.id === id)!;
const hurt = (fight: Fight) =>
  fight.fighters
    .filter((f) => f.hp > 0 && f.hp < f.def.stats.maxHp)
    .map((f) => f.def.id);

const fire = {
  type: "damage",
  kind: "magical",
  element: "fire",
  power: 1,
} as const;

describe("tryCast's areas", () => {
  it("given a line spell, when it is cast, then it hits the target and the foe right behind it, not one beside", () => {
    const fight = fightWith(skill(fire, { area: "line" }), [
      [still("a"), "enemy", AHEAD],
      [still("b"), "enemy", BEHIND],
      [still("s"), "enemy", BESIDE],
    ]);

    fight.fighters[0]!.targetId = named(fight, "a").id;

    tryCast(fight, fight.fighters[0]!);

    expect(hurt(fight)).toEqual(["a", "b"]);
  });

  it("given a plus spell, when it is cast, then it hits the living foes around the target but no ally or fallen foe there", () => {
    const fight = fightWith(skill(fire, { area: "plus" }), [
      [still("a"), "enemy", AHEAD],
      [still("b"), "enemy", BEHIND],
      [still("ally"), "player", BETWEEN],
      [still("dead"), "enemy", BESIDE],
    ]);
    named(fight, "dead").hp = 0;

    tryCast(fight, fight.fighters[0]!);

    expect(hurt(fight)).toEqual(["a", "b"]);
    expect(named(fight, "dead").hp).toBe(0);
  });

  it("given a row spell, when it is cast, then it hits the foes in the target's row only", () => {
    const fight = fightWith(skill(fire, { area: "row" }), [
      [still("a"), "enemy", AHEAD],
      [still("s"), "enemy", BESIDE],
      [still("b"), "enemy", BEHIND],
    ]);

    tryCast(fight, fight.fighters[0]!);

    expect(hurt(fight)).toEqual(["a", "s"]);
  });

  it("given a reach spell, when it is cast, then it hits every foe in the caster's range", () => {
    const fight = fightWith(skill(fire, { area: "reach" }), [
      [still("a"), "enemy", AHEAD],
      [still("far"), "enemy", { col: 3, row: 0 }],
    ]);

    tryCast(fight, fight.fighters[0]!);

    expect(hurt(fight)).toEqual(["a"]);
  });
});

describe("tryCast's aim", () => {
  it("given a skill on 'any' that harms, when it is cast, then it goes to the foe", () => {
    const slow = skill(
      {
        type: "modify",
        modifier: {
          name: "Slow",
          stat: "speed",
          op: "mul",
          value: 0.5,
          duration: 100,
          harmful: true,
        },
      },
      { target: "any" },
    );
    const fight = fightWith(slow, [[still("a"), "enemy", AHEAD]]);

    tryCast(fight, fight.fighters[0]!);

    expect(named(fight, "a").modifiers.map((m) => m.name)).toEqual(["Slow"]);
    expect(fight.fighters[0]!.modifiers).toEqual([]);
  });

  it("given a helpful status on 'any', when it is cast, then it goes to the most hurt ally", () => {
    const regen = skill(
      {
        type: "status",
        status: {
          id: "r",
          name: "Regen",
          effect: "heal",
          harmful: false,
          stat: "magic",
          power: 1,
          interval: 10,
          ticks: 3,
        },
      },
      { target: "any" },
    );
    const fight = fightWith(regen, [
      [still("ally"), "player", BETWEEN],
      [still("a"), "enemy", AHEAD],
    ]);
    named(fight, "ally").hp = 50;

    tryCast(fight, fight.fighters[0]!);

    expect(named(fight, "ally").ticking.map((t) => t.name)).toEqual(["Regen"]);
    expect(named(fight, "a").ticking).toEqual([]);
  });

  it("given a current target out of range, when a skill is due, then nothing is cast and the mana is kept", () => {
    const fight = fightWith(skill(fire), [
      [still("far"), "enemy", { col: 3, row: 0 }],
      [still("a"), "enemy", AHEAD],
    ]);
    const caster = fight.fighters[0]!;
    caster.targetId = named(fight, "far").id;

    const cast = tryCast(fight, caster);

    expect(cast).toBe(false);
    expect(caster.mana).toBe(1000);
    expect(fight.events).toEqual([]);
  });

  it("given a target in range, when a skill is cast, then it is told, the mana empties and the next skill comes up", () => {
    const fight = fightWith(skill(fire, { name: "Fire" }), [
      [still("a"), "enemy", AHEAD],
    ]);
    const caster = fight.fighters[0]!;

    const cast = tryCast(fight, caster);

    expect(cast).toBe(true);
    expect(fight.events[0]).toEqual({
      kind: "cast",
      source: caster.id,
      skill: "Fire",
    });
    expect(caster.mana).toBe(0);
    expect(caster.skillIndex).toBe(1);
  });
});

describe("tryCast's effects", () => {
  it("given a finisher, when the target is exactly at the threshold, then it hits at plain power", () => {
    const finisher = skill({ type: "strike", power: 1, finisher: 5 });
    const fight = fightWith(finisher, [[still("a"), "enemy", AHEAD]]);
    named(fight, "a").hp = 30;

    tryCast(fight, fight.fighters[0]!);

    expect(named(fight, "a").hp).toBe(20);
  });

  it("given a draining spell, when it hits, then the caster heals by the share of the damage", () => {
    const drain = skill({ ...fire, power: 2, drain: 0.5 });
    const fight = fightWith(drain, [[still("a"), "enemy", AHEAD]]);
    fight.fighters[0]!.hp = 50;

    tryCast(fight, fight.fighters[0]!);

    const dealt = 100 - named(fight, "a").hp;
    expect(dealt).toBeGreaterThan(0);
    expect(fight.fighters[0]!.hp).toBe(50 + Math.round(dealt * 0.5));
  });

  it("given a spell without drain, when it hits, then the caster does not heal", () => {
    const fight = fightWith(skill(fire), [[still("a"), "enemy", AHEAD]]);
    fight.fighters[0]!.hp = 50;

    tryCast(fight, fight.fighters[0]!);

    expect(fight.fighters[0]!.hp).toBe(50);
  });

  it("given a buff already on, when it is cast again, then it is renewed, not stacked, and lasts its duration from now", () => {
    const rage = skill(
      {
        type: "modify",
        modifier: {
          name: "Rage",
          stat: "attack",
          op: "mul",
          value: 2,
          duration: 100,
          harmful: false,
        },
      },
      { target: "self" },
    );
    const fight = fightWith(rage, [[still("a"), "enemy", AHEAD]]);
    const caster = fight.fighters[0]!;
    caster.modifiers = [
      { name: "Rage", stat: "attack", op: "mul", value: 2, until: 3 },
      { name: "Other", stat: "magic", op: "mul", value: 2, until: 3 },
    ];
    fight.tick = 7;

    tryCast(fight, caster);

    expect(caster.modifiers).toEqual([
      { name: "Other", stat: "magic", op: "mul", value: 2, until: 3 },
      {
        name: "Rage",
        stat: "attack",
        op: "mul",
        value: 2,
        until: 7 + 100 / GAME_TIME_PER_TICK,
      },
    ]);
  });

  it("given a status already ticking, when it is cast again with a very short interval, then it is renewed and ticks every tick", () => {
    const burn = skill({
      type: "status",
      status: {
        id: "b",
        name: "Burn",
        effect: "damage",
        damageType: "fire",
        harmful: true,
        stat: "magic",
        power: 1,
        interval: 1,
        ticks: 4,
      },
    });
    const fight = fightWith(burn, [[still("a"), "enemy", AHEAD]]);
    const target = named(fight, "a");
    target.ticking = [
      { name: "Burn", amount: 1, every: 5, next: 5, left: 1, harm: true },
      { name: "Other", amount: 1, every: 5, next: 5, left: 1, harm: true },
    ];
    fight.tick = 2;

    tryCast(fight, fight.fighters[0]!);

    expect(target.ticking).toEqual([
      { name: "Other", amount: 1, every: 5, next: 5, left: 1, harm: true },
      {
        name: "Burn",
        amount: 10,
        damageType: "fire",
        every: 1,
        next: 3,
        left: 4,
        harm: true,
      },
    ]);
  });
});

describe("tryCast's boulders", () => {
  const boulder = still("boulder", {
    name: "Boulder",
    obstacle: true,
    stats: { ...unit().stats, maxHp: 40, speed: 0 },
  });
  const raise = (limit?: number) =>
    skill(
      {
        type: "summon",
        creature: boulder,
        anySide: true,
        ...(limit ? { limit } : {}),
      },
      { name: "Raise Boulder" },
    );
  const shatter = skill(
    { type: "shatter", power: 2, element: "impact" },
    { name: "Shatter", target: "any" },
  );
  /** A boulder of the caster's at `hex`, raised before. */
  const raised = (
    fight: Fight,
    hex: { col: number; row: number },
    tick = 0,
  ) => {
    const caster = fight.fighters[0]!;
    const rock: Fighter = {
      ...caster,
      id: `old-${tick}`,
      def: boulder,
      hex,
      hp: 40,
      mana: 0,
      ownerId: caster.id,
    };
    fight.fighters.push(rock);
    return rock;
  };

  it("given a target in reach, when a boulder is raised, then it stands next to the target on the free hex nearest the caster, whole and the caster's", () => {
    const fight = fightWith(raise(), [[still("a"), "enemy", AHEAD]]);
    const caster = fight.fighters[0]!;
    fight.tick = 4;

    const cast = tryCast(fight, caster);

    const rock = fight.fighters.at(-1)!;
    expect(cast).toBe(true);
    expect(rock).toMatchObject({
      id: `${caster.id}-boulder-4`,
      name: "Boulder",
      side: "player",
      hp: 40,
      ownerId: caster.id,
      modifiers: [],
      ticking: [],
    });
    expect(distance(rock.hex, AHEAD)).toBe(1);
    expect(distance(rock.hex, CASTER)).toBe(1);
    expect(caster.mana).toBe(0);
    expect(caster.skillIndex).toBe(1);
  });

  it("given a boulder up and a limit of one, when another is raised, then the old one crumbles", () => {
    const fight = fightWith(raise(), [[still("a"), "enemy", AHEAD]]);
    const old = raised(fight, { col: 0, row: 7 });

    tryCast(fight, fight.fighters[0]!);

    expect(old.hp).toBe(0);
    expect(fight.events).toContainEqual({ kind: "fall", target: old.id });
  });

  it("given a boulder up and a limit of two, when another is raised, then both stand", () => {
    const fight = fightWith(raise(2), [[still("a"), "enemy", AHEAD]]);
    const old = raised(fight, { col: 0, row: 7 });

    tryCast(fight, fight.fighters[0]!);

    expect(old.hp).toBe(40);
    expect(fight.events.map((e) => e.kind)).toEqual(["cast"]);
  });

  it("given a target with every hex around it taken, when a boulder is due, then none is raised and the mana is kept", () => {
    const around = [
      { col: 4, row: 4 },
      { col: 2, row: 4 },
      { col: 3, row: 3 },
      { col: 2, row: 3 },
      { col: 3, row: 5 },
      { col: 2, row: 5 },
    ];
    const fight = fightWith(raise(), [
      [still("a"), "enemy", AHEAD],
      ...around.map(
        (hex, i) => [still(`w${i}`), "player", hex] as Parameters<typeof at>,
      ),
    ]);
    const count = fight.fighters.length;

    const cast = tryCast(fight, fight.fighters[0]!);

    expect(cast).toBe(false);
    expect(fight.fighters).toHaveLength(count);
    expect(fight.fighters[0]!.mana).toBe(1000);
  });

  it("given a boulder among friends and foes, when it is shattered, then everyone living next to it is hit and it falls", () => {
    const fight = fightWith(shatter, [
      [still("a"), "enemy", AHEAD],
      [still("ally"), "player", { col: 2, row: 5 }],
      [still("dead"), "enemy", { col: 2, row: 3 }],
      [still("far"), "enemy", { col: 0, row: 0 }],
    ]);
    named(fight, "dead").hp = 0;
    const rock = raised(fight, { col: 2, row: 4 });

    tryCast(fight, fight.fighters[0]!);

    expect(hurt(fight).sort()).toEqual(["a", "ally"]);
    expect(named(fight, "dead").hp).toBe(0);
    expect(rock.hp).toBe(0);
    expect(fight.events.at(-1)).toEqual({ kind: "fall", target: rock.id });
  });

  it("given no boulder, when Shatter is due, then nothing is cast and the next skill comes up", () => {
    const fight = fightWith(shatter, [[still("a"), "enemy", AHEAD]]);
    const caster = fight.fighters[0]!;

    const cast = tryCast(fight, caster);

    expect(cast).toBe(false);
    expect(caster.skillIndex).toBe(1);
    expect(caster.mana).toBe(1000);
  });
});
