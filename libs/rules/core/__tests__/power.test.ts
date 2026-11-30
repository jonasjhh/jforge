import { describe, expect, it } from "vitest";
import {
  DAMAGE_TYPES,
  type Creature,
  type Skill,
  type SkillEffect,
  type StatusDef,
} from "../format";
import {
  durabilityOf,
  estimatePower,
  offenceOf,
  type PowerTuning,
} from "../power";
import { skill } from "./skill";

const tuning: PowerTuning = {
  scale: 0.023,
  min: 1,
  poison: { power: 0.4, ticks: 5 },
  ignite: { power: 0.15, ticks: 5 },
  bleed: { power: 0.15, ticks: 5 },
};

const unit = (scale: number): Creature => ({
  id: "unit",
  name: "Unit",
  stats: {
    maxHp: 100 * scale,
    maxMp: 0,
    attack: 20 * scale,
    magic: 0,
    defence: 0,
    spirit: 0,
    speed: 10,
  },
  weapon: {
    id: "fists",
    name: "Fists",
    columns: 1,
    depth: 1,
    damageType: "blunt",
    kind: "melee",
  },
});

describe("estimatePower", () => {
  it("given a unit with twice the HP and attack of another, when both are estimated, then its estimate is twice as high", () => {
    const weak = unit(4);
    const strong = unit(8);

    const ratio = estimatePower(strong, tuning) / estimatePower(weak, tuning);

    expect(ratio).toBeCloseTo(2, 1);
  });

  it("given a game's tuning with twice the scale, when a unit is estimated, then the estimate is twice as high", () => {
    const def = unit(4);

    const doubled = estimatePower(def, { ...tuning, scale: tuning.scale * 2 });

    expect(doubled).toBeCloseTo(2 * estimatePower(def, tuning), 0);
  });

  it("given a harmless unit, when it is estimated, then it is worth the tuning's least", () => {
    const def = unit(0);

    const power = estimatePower(def, { ...tuning, min: 3 });

    expect(power).toBe(3);
  });
});

const base = (more: Partial<Creature> = {}): Creature => ({
  ...unit(1),
  stats: {
    maxHp: 100,
    maxMp: 40,
    attack: 20,
    magic: 30,
    defence: 10,
    spirit: 30,
    speed: 10,
  },
  ...more,
});
const ticking = (
  effect: StatusDef["effect"],
  more: Partial<StatusDef> = {},
): StatusDef => ({
  id: effect,
  name: effect,
  effect,
  harmful: true,
  stat: "attack",
  power: 0.4,
  interval: 30,
  ticks: 5,
  ...more,
});
type Strike = Extract<SkillEffect, { type: "strike" }>;
const strike = (more: Partial<Strike> = {}): SkillEffect => ({
  type: "strike",
  power: 1.5,
  ...more,
});
const spell = { type: "damage", kind: "magical", element: "fire", power: 1 };
const withSkills = (...skills: Skill[]) => base({ skills });
const odd: PowerTuning = {
  ...tuning,
  ignite: { power: 0.15, ticks: 5 },
  bleed: { power: 0.2, ticks: 4 },
};

describe("offenceOf", () => {
  // The base unit hits for its attack, 20, ten times a game time unit.
  it.each<[string, Creature, number]>([
    ["a unit with fists", base(), 200],
    [
      "fists that count half the speed",
      base({ weapon: { ...base().weapon, speedShare: 0.5 } }),
      250,
    ],
    [
      "a weapon of power 1.2 and an off hand of 0.5",
      base({
        weapon: { ...base().weapon, power: 1.2 },
        offHand: { ...base().weapon, power: 0.5 },
      }),
      340,
    ],
    [
      "a venomous bite",
      base({ weapon: { ...base().weapon, onHit: ticking("damage") } }),
      300,
    ],
    [
      "a bite that only silences",
      base({ weapon: { ...base().weapon, onHit: ticking("silence") } }),
      200,
    ],
    [
      "a blade it can coat",
      withSkills(
        skill("coat", {
          target: "self",
          effect: { type: "status", status: ticking("coat") },
        }),
      ),
      420,
    ],
    [
      "a venomous bite and a blade it can coat",
      base({
        weapon: { ...base().weapon, onHit: ticking("damage") },
        skills: [
          skill("coat", {
            target: "self",
            effect: { type: "status", status: ticking("coat") },
          }),
        ],
      }),
      420,
    ],
    [
      "a strike of power 1.5",
      withSkills(skill("s", { mpCost: 0, effect: strike() })),
      300,
    ],
    [
      "a strike half of magic",
      withSkills(
        skill("s", { mpCost: 0, effect: strike({ magicShare: 0.5 }) }),
      ),
      375,
    ],
    [
      "a strike that ignites",
      withSkills(
        skill("s", { mpCost: 0, effect: strike({ leaves: "ignite" }) }),
      ),
      337.5,
    ],
    [
      "a strike that bleeds",
      withSkills(
        skill("s", { mpCost: 0, effect: strike({ leaves: "bleed" }) }),
      ),
      340,
    ],
    [
      "a strike that hits twice",
      withSkills(skill("s", { mpCost: 0, effect: strike({ hits: 2 }) })),
      600,
    ],
    [
      "a spell it can cast four times",
      withSkills(skill("d", { mpCost: 10 })),
      300,
    ],
    [
      "a spell on a plus",
      withSkills(skill("d", { mpCost: 10, area: "plus" })),
      900,
    ],
    [
      "a spell shared by everyone it catches",
      withSkills(
        skill("d", {
          mpCost: 10,
          area: "plus",
          effect: { ...spell, split: 2 } as SkillEffect,
        }),
      ),
      600,
    ],
    ["a slow spell", withSkills(skill("d", { mpCost: 10, castTime: 50 })), 225],
    [
      "a spell it can cast only twice",
      withSkills(skill("d", { mpCost: 20, area: "plus" })),
      450,
    ],
    [
      "a shatter",
      withSkills(
        skill("sh", {
          mpCost: 10,
          effect: { type: "shatter", power: 1, element: "arcane" },
        }),
      ),
      300,
    ],
    [
      "a curse",
      withSkills(
        skill("c", {
          mpCost: 10,
          effect: {
            type: "status",
            status: ticking("damage", { stat: "magic", power: 2 }),
          },
        }),
      ),
      750,
    ],
    [
      "a bomb it can cast twice",
      withSkills(
        skill("b", {
          mpCost: 20,
          area: "plus",
          effect: {
            type: "status",
            status: ticking("bomb", { stat: "magic", power: 1 }),
          },
        }),
      ),
      337.5,
    ],
    [
      "a bomb for nothing",
      withSkills(
        skill("b", {
          mpCost: 0,
          effect: {
            type: "status",
            status: ticking("bomb", { stat: "magic", power: 1 }),
          },
        }),
      ),
      675,
    ],
    [
      "a spell it cannot pay for",
      withSkills(skill("d", { mpCost: 50, area: "plus" })),
      200,
    ],
    [
      "a heal",
      withSkills(skill("h", { effect: { type: "heal", power: 1 } })),
      280,
    ],
    [
      "five heals",
      withSkills(
        ...[1, 2, 3, 4, 5].map((i) =>
          skill(`h${i}`, { effect: { type: "heal", power: 1 } }),
        ),
      ),
      520,
    ],
    [
      "a teleport and a restore",
      withSkills(
        skill("t", { effect: { type: "teleport" } }),
        skill("r", { effect: { type: "restoreMp", amount: 10 } }),
      ),
      200,
    ],
  ])(
    "given %s, when its offence is estimated, then it is %f",
    (_, def, want) => {
      const offence = offenceOf(def, odd);

      expect(offence).toBeCloseTo(want, 6);
    },
  );
});

describe("durabilityOf", () => {
  const every = (value: number) =>
    Object.fromEntries(DAMAGE_TYPES.map((type) => [type, value]));
  // The base unit has 100 HP and an average guard of 20: 1.4 times that.
  it.each<[string, Creature, number]>([
    ["a unit with no resistances", base(), 140],
    [
      "a unit that takes half of everything",
      base({ resistances: every(0.5) }),
      280,
    ],
    ["a unit immune to everything", base({ resistances: every(0) }), 1400],
    [
      "a unit immune to fire alone",
      base({ resistances: { fire: 0 } }),
      (140 * DAMAGE_TYPES.length) / (DAMAGE_TYPES.length - 1),
    ],
    [
      "a beast, which takes more from piercing",
      base({ traits: ["beast"] }),
      (140 * DAMAGE_TYPES.length) / (DAMAGE_TYPES.length + 0.5),
    ],
    [
      "a unit that can revive",
      withSkills(skill("rv", { effect: { type: "revive", power: 1 } })),
      196,
    ],
    [
      "a unit with a revive it cannot pay for",
      withSkills(
        skill("rv", { mpCost: 50, effect: { type: "revive", power: 1 } }),
      ),
      140,
    ],
    ["a unit with a shield that blocks half", base({ block: 0.5 }), 140 / 0.75],
  ])(
    "given %s, when its durability is estimated, then it is %f",
    (_, def, want) => {
      const durability = durabilityOf(def);

      expect(durability).toBeCloseTo(want, 6);
    },
  );
});

describe("estimatePower of a known unit", () => {
  it("given a unit of offence 200 and durability 140, when it is estimated, then it is the scaled root of their product, to a tenth", () => {
    const def = base();

    const power = estimatePower(def, tuning);

    // 0.023 x sqrt(200 x 140) = 3.847...
    expect(power).toBe(3.8);
  });
});
