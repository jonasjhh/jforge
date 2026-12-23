import { describe, expect, it } from "vitest";
import type { Creature, Skill, StatusDef, Weapon } from "../format";
import { effectSummary, skillProblems } from "../skills";
import { EFFECT, skill } from "./skill";

const withEffect = (
  effect: Skill["effect"],
  more: Partial<Skill> = {},
): Skill => ({
  ...skill("s"),
  effect,
  ...more,
});

describe("effectSummary", () => {
  const add = (value: number) =>
    withEffect({
      type: "modify",
      modifier: {
        name: "x",
        stat: "defence",
        op: "add",
        value,
        duration: 50,
        harmful: value < 0,
      },
    });
  const strike = (more: object) =>
    withEffect({ type: "strike", power: 1, ...more });

  it.each<[string, Skill, string]>([
    [
      "a strike",
      withEffect({ type: "strike", power: 1.5 }),
      "weapon strike ×1.5",
    ],
    ["a heal", withEffect({ type: "heal", power: 2 }), "heals ×2 magic"],
    ["a buff", withEffect(EFFECT.modify), "attack ×1.5 for 100"],
    ["a gain of 5", add(5), "defence +5 for 50"],
    ["a loss of 5", add(-5), "defence -5 for 50"],
    ["a pull", strike({ push: -1 }), "weapon strike ×1, pulls 1"],
    ["a steal", strike({ stealMp: 5 }), "weapon strike ×1, steals 5 MP"],
    ["a throw", strike({ thrown: true }), "thrown weapon strike ×1"],
    [
      "a slam by defence",
      strike({ byDefence: true, staggerPerDefence: 0.01 }),
      "weapon strike ×1 by defence, staggers 1% per defence (up to 50%)",
    ],
    [
      "an execution",
      strike({ execute: 0.2 }),
      "executes a foe below 20% HP (not a boss): all its HP, past shields",
    ],
    [
      "a finisher under half HP",
      strike({ finisher: 3, finishBelow: 0.5 }),
      "weapon strike ×1, ×3 below 50% HP",
    ],
    [
      "a heal of max HP",
      withEffect({ type: "heal", power: 1, of: "maxHp" }),
      "heals ×1 max HP",
    ],
    [
      "a heave of one row",
      withEffect({ type: "heave", rows: 1 }),
      "heaves back 1 row",
    ],
    [
      "a heave of two rows",
      withEffect({ type: "heave", rows: 2 }),
      "heaves back 2 rows",
    ],
    [
      "a gauge set",
      withEffect({ type: "gauge", to: 0.5 }),
      "sets the turn gauge to 50%",
    ],
    [
      "an MP restore",
      withEffect({ type: "restoreMp", amount: 3 }),
      "restores 3 MP",
    ],
    [
      "a strike that leaves a burn",
      withEffect({ type: "strike", power: 0.8, leaves: "ignite" }),
      "weapon strike ×0.8, sets burning",
    ],
    [
      "a strike that leaves a bleed",
      withEffect({ type: "strike", power: 0.8, leaves: "bleed" }),
      "weapon strike ×0.8, bleeds",
    ],
    [
      "a strike that sunders",
      withEffect({ type: "strike", power: 1, leaves: "sunder" }),
      "weapon strike ×1, sunders defence",
    ],
    [
      "a strike that garrotes",
      withEffect({ type: "strike", power: 0.3, leaves: "garrote" }),
      "weapon strike ×0.3, garrotes (bleeds by max HP, silences)",
    ],
    [
      "a strike that bleeds out a garrote",
      withEffect({ type: "strike", power: 0.8, bleedOut: 1.5 }),
      "weapon strike ×0.8, bleeds out a garrote at ×1.5",
    ],
    [
      "a strike that chills",
      withEffect({ type: "strike", power: 1, leaves: "chill" }),
      "weapon strike ×1, chills",
    ],
    [
      "a strike that hits twice",
      withEffect({ type: "strike", power: 0.6, hits: 2 }),
      "weapon strike ×0.6, 2 hits",
    ],
  ])(
    "given %s, when it is summed up, then it reads as said",
    (_, skill, text) => {
      const summary = effectSummary(skill);

      expect(summary).toBe(text);
    },
  );

  it("given a strike with every option, when it is summed up, then the options come in order", () => {
    const skill = strike({
      advance: true,
      push: 2,
      leaves: "pin",
      weaken: 0.5,
      stagger: 0.25,
      armourPierce: 0.4,
      finisher: 2,
      mend: 0.3,
    });

    const summary = effectSummary(skill);

    expect(summary).toBe(
      "charging weapon strike ×1, pushes 2, pins, " +
        "weakens to ×0.5, staggers 25%, ignores 40% defence, " +
        "×2 below 30% HP, heals the most-hurt ally 30% of the damage",
    );
  });

  it("given a row spell with every damage option, when it is summed up, then the options come before the area", () => {
    const skill = withEffect(
      {
        type: "damage",
        kind: "magical",
        element: "cold",
        power: 1,
        split: 2,
        vsEmpowered: 1.5,
        drain: 0.5,
        burnMp: 4,
        chill: true,
      },
      { area: "row" },
    );

    const summary = effectSummary(skill);

    expect(summary).toBe(
      "cold damage ×1 each, ×2 shared (×1.5 if empowered), drains 50%, " +
        "burns 4 MP, chills, row",
    );
  });

  it("given a blessing that leaves the damage dealt alone, when it is summed up, then it wards", () => {
    const skill = withEffect({
      type: "status",
      status: {
        ...(EFFECT.status as Extract<Skill["effect"], { type: "status" }>)
          .status,
        effect: "bless",
        dealt: 1,
        taken: 0.4,
      },
    });

    const summary = effectSummary(skill);

    expect(summary).toMatch(/^wards: takes ×0\.4 for /);
  });

  it("given a blessing that also changes speed, when it is summed up, then the speed is named", () => {
    const skill = withEffect({
      type: "status",
      status: {
        ...(EFFECT.status as Extract<Skill["effect"], { type: "status" }>)
          .status,
        effect: "bless",
        dealt: 1.4,
        taken: 1.25,
        speed: 1.5,
      },
    });

    const summary = effectSummary(skill);

    expect(summary).toMatch(
      /^blesses: deals ×1\.4, takes ×1\.25, speed ×1\.5 for /,
    );
  });

  it("given a spell that jumps twice, when it is summed up, then it says how often and how hard", () => {
    const skill = withEffect({
      type: "damage",
      kind: "magical",
      element: "lightning",
      power: 1,
      chain: 0.6,
      jumps: 2,
    });

    const summary = effectSummary(skill);

    expect(summary).toBe(
      "lightning damage ×1, jumps 2 times to the weakest neighbour at 60%",
    );
  });

  it("given a charging spell, when it is summed up, then the charge's power, cost and cap are named", () => {
    const skill = withEffect({
      type: "damage",
      kind: "magical",
      element: "arcane",
      power: 0.9,
      charge: { bonus: 0.25, max: 4, cost: 1 },
    });

    const summary = effectSummary(skill);

    expect(summary).toBe(
      "arcane damage ×0.9, charges: +25% power and +1 MP per charge, up to 4",
    );
  });

  it("given a ground spell on a row, when it is summed up, then the burn on whoever stands there is named", () => {
    const skill = withEffect(
      {
        type: "ground",
        ground: {
          id: "w",
          name: "Wall",
          effect: "damage",
          harmful: true,
          damageType: "fire",
          stat: "magic",
          power: 0.3,
          interval: 50,
          ticks: 5,
        },
      },
      { area: "row" },
    );

    const summary = effectSummary(skill);

    expect(summary).toBe(
      "sets the ground alight: fire damage ×0.3 magic over 5 ticks on whoever stands there, row",
    );
  });

  it("given a square spell weaker off its aim, when it is summed up, then the edge is named", () => {
    const skill = withEffect(
      {
        type: "damage",
        kind: "magical",
        element: "impact",
        power: 2,
        edge: 0.6,
      },
      { area: "square" },
    );

    const summary = effectSummary(skill);

    expect(summary).toBe("impact damage ×2, ×0.6 off the aimed cell, square");
  });

  it("given a staggering front-row spell, when it is summed up, then the stagger and the front row are named", () => {
    const skill = withEffect(
      {
        type: "damage",
        kind: "magical",
        element: "lightning",
        power: 0.6,
        stagger: 0.25,
      },
      { area: "row", frontRow: true },
    );

    const summary = effectSummary(skill);

    expect(summary).toBe(
      "lightning damage ×0.6, staggers 25%, row, enemy front row",
    );
  });
});

describe("skillProblems", () => {
  it.each<[string, Skill]>([
    ["Give the skill a name.", withEffect(EFFECT.damage, { name: " " })],
    ["MP cost can't be negative.", withEffect(EFFECT.damage, { mpCost: -1 })],
    ["Power must be above 0.", withEffect({ type: "heal", power: 0 })],
    [
      "A thrown strike can't blink or charge.",
      withEffect({ type: "strike", power: 1, thrown: true, advance: true }),
    ],
    [
      "An execution needs a single target and a share of HP between 0 and 1.",
      withEffect({ type: "strike", power: 1, execute: 1.5 }),
    ],
    [
      "A weapon strike must target an enemy.",
      withEffect({ type: "strike", power: 1 }, { target: "ally" }),
    ],
    [
      "A buff or debuff needs a duration.",
      withEffect({
        type: "modify",
        modifier: {
          name: "x",
          stat: "speed",
          op: "mul",
          value: 2,
          duration: 0,
          harmful: false,
        },
      }),
    ],
    [
      "A jump needs a single target.",
      withEffect({ ...EFFECT.damage, chain: 0.5 }, { area: "plus" }),
    ],
    [
      "A front-row skill targets an enemy.",
      withEffect(EFFECT.damage, { target: "ally", frontRow: true }),
    ],
    [
      "A ground covers a row.",
      withEffect({
        type: "ground",
        ground: {
          id: "w",
          name: "Wall",
          effect: "damage",
          harmful: true,
          stat: "magic",
          power: 0.3,
          interval: 50,
          ticks: 5,
        },
      }),
    ],
    ...(
      [
        ["Name the ground.", { name: " " }],
        ["A ground needs a duration.", { ticks: 0 }],
        ["A ground needs a duration.", { interval: 0 }],
        ["A ground only deals damage for now.", { effect: "heal" }],
      ] as const
    ).map(
      ([problem, changes]) =>
        [
          problem,
          withEffect(
            {
              type: "ground",
              ground: {
                id: "w",
                name: "Wall",
                effect: "damage",
                harmful: true,
                stat: "magic",
                power: 0.3,
                interval: 50,
                ticks: 5,
                ...changes,
              },
            },
            { area: "row" },
          ),
        ] as [string, Skill],
    ),
  ])(
    "given a skill that breaks a rule, when it is checked, then it reports: %s",
    (problem, skill) => {
      const problems = skillProblems(skill);

      expect(problems).toContain(problem);
    },
  );
});

describe("skillProblems at the edges", () => {
  /** The problems of a skill with `type`'s default effect, changed. */
  const problemsOf = (
    type: "gauge" | "heave" | "restoreMp",
    change: Record<string, number>,
  ) =>
    skillProblems(
      withEffect({ ...EFFECT[type], ...change } as Skill["effect"]),
    );
  const GAUGE = "The gauge must be set above 0 and at most full.";
  const HEAVE = "Heave at least one row.";
  const MP = "Restore at least 1 MP.";

  it.each([
    ["gauge", { to: 0 }, GAUGE, true],
    ["gauge", { to: 0.01 }, GAUGE, false],
    ["gauge", { to: 1 }, GAUGE, false],
    ["gauge", { to: 1.01 }, GAUGE, true],
    ["heave", { rows: 0 }, HEAVE, true],
    ["heave", { rows: 1 }, HEAVE, false],
    ["restoreMp", { amount: 0 }, MP, true],
    ["restoreMp", { amount: 1 }, MP, false],
  ] as const)(
    "given a %s set to %o, when it is checked, then '%s' is reported: %s",
    (type, change, problem, reported) => {
      const problems = problemsOf(type, change);

      expect(problems.includes(problem)).toBe(reported);
    },
  );

  const heal = (power: number) => withEffect({ type: "heal", power });

  it.each<[string, Skill]>([
    ["a heal of power just above 0", heal(0.01)],
    ["a heal costing no MP or HP", { ...heal(1), mpCost: 0, hpCost: 0 }],
  ])("given %s, when it is checked, then nothing is wrong", (_, skill) => {
    const problems = skillProblems(skill);

    expect(problems).toEqual([]);
  });

  it("given a negative HP cost, when it is checked, then it is reported", () => {
    const skill = { ...heal(1), hpCost: -1 };

    const problems = skillProblems(skill);

    expect(problems).toContain("HP cost can't be negative.");
  });

  const DURATION = "A buff or debuff needs a duration.";
  const lasting = (type: "modify" | "sacrifice", duration: number) => {
    const effect = EFFECT[type] as Extract<
      Skill["effect"],
      { type: "modify" | "sacrifice" }
    >;
    return withEffect({
      ...effect,
      modifier: { ...effect.modifier, duration },
    });
  };

  it.each([
    ["modify", 0, true],
    ["modify", 1, false],
    ["sacrifice", 0, true],
    ["sacrifice", 1, false],
  ] as const)(
    "given a %s lasting %d, when it is checked, then a missing duration is reported: %s",
    (type, duration, reported) => {
      const skill = lasting(type, duration);

      const problems = skillProblems(skill);

      expect(problems.includes(DURATION)).toBe(reported);
    },
  );

  const status = (change: object) => {
    const effect = EFFECT.status as Extract<
      Skill["effect"],
      { type: "status" }
    >;
    return withEffect({ ...effect, status: { ...effect.status, ...change } });
  };

  it("given a default status, when it is checked, then nothing is wrong", () => {
    const skill = status({});

    const problems = skillProblems(skill);

    expect(problems).toEqual([]);
  });

  it.each([
    ["a blank name", { name: "  " }, "Name the status.", true],
    ["an interval of 0", { interval: 0 }, "A status needs a duration.", true],
    ["no ticks", { ticks: 0 }, "A status needs a duration.", true],
    ["one tick", { ticks: 1 }, "A status needs a duration.", false],
  ] as const)(
    "given a status with %s, when it is checked, then '%s' is reported: %s",
    (_, change, problem, reported) => {
      const skill = status(change);

      const problems = skillProblems(skill);

      expect(problems.includes(problem)).toBe(reported);
    },
  );

  it.each([
    ["heave", { rows: 0 }, [HEAVE]],
    ["gauge", { to: 0 }, [GAUGE]],
  ] as const)(
    "given a %s with one problem, when it is checked, then only that problem is reported",
    (type, change, expected) => {
      const problems = problemsOf(type, change);

      expect(problems).toEqual(expected);
    },
  );
});

describe("skillProblems of effects on armour and time", () => {
  const reinforce = {
    type: "reinforce",
    name: "Reinforce",
    factor: 2,
    least: 1,
    duration: 100,
  } as const;
  const FACTOR = "Reinforcing needs a factor above 1 and a duration.";

  it.each([
    ["reinforcing", reinforce, []],
    ["reinforcing by nothing", { ...reinforce, factor: 1 }, [FACTOR]],
    ["reinforcing for no time", { ...reinforce, duration: 0 }, [FACTOR]],
    ["prolonging by half", { type: "prolong", share: 0.5 }, []],
    [
      "prolonging by nothing",
      { type: "prolong", share: 0 },
      ["Prolong by more than nothing."],
    ],
  ] as const)(
    "given a skill %s, when it is checked, then its problems are %j",
    (_, effect, expected) => {
      const skill = withEffect(effect);

      const problems = skillProblems(skill);

      expect(problems).toEqual(expected);
    },
  );
});

describe("effectSummary of a staggering status", () => {
  it("given a status that also staggers 15%, when it is summed up, then it says so", () => {
    const status = EFFECT.status as Extract<
      Skill["effect"],
      { type: "status" }
    >;
    const skill = withEffect({ ...status, stagger: 0.15 });

    const summary = effectSummary(skill);

    expect(summary).toContain(", staggers 15%");
  });
});

describe("effectSummary of every status", () => {
  const base = (EFFECT.status as Extract<Skill["effect"], { type: "status" }>)
    .status;
  /** A self-targeted skill putting a status with `effect` on for 30. */
  const statusSkill = (effect: StatusDef["effect"], more: object = {}) =>
    withEffect({ type: "status", status: { ...base, effect, ...more } });

  it.each<[StatusDef["effect"], object, string]>([
    ["damage", {}, "poison damage ×0.3 magic over 5 ticks"],
    ["heal", {}, "heals ×0.3 magic over 5 ticks"],
    ["bomb", {}, "bomb: poison damage ×0.3 magic after 30"],
    ["shield", {}, "shield of ×0.3 magic for 30"],
    ["manaShield", {}, "mana shield: damage drains MP instead of HP for 30"],
    ["stealth", {}, "stealth for 30: ambush ×2"],
    ["smoke", {}, "hides an ally: can't be singled out for 30"],
    ["lifeline", {}, "can't be knocked out for 30"],
    ["taunt", {}, "taunts for 30"],
    ["intercept", {}, "intercepts for 30"],
    ["coat", {}, "coats the blade: weapon hits poison for 30"],
    ["bless", {}, "blesses: deals ×1.2, takes ×0.8 for 30"],
    ["bless", { dealt: 1 }, "wards: takes ×0.8 for 30"],
    ["stoneSkin", {}, "stone skin: defence ×1.5, unpushable for 30"],
    ["expose", {}, "exposes: takes ×1.3 for 30"],
    ["weaken", {}, "weakens: deals ×0.75 for 30"],
    ["silence", {}, "silences for 30"],
    ["petrify", {}, "petrifies for 30: can't act, takes ×0.5"],
    [
      "flameShield",
      {},
      "defence ×1.3, melee attackers take poison damage ×0.3 magic for 30",
    ],
    [
      "flameShield",
      { defence: 1, damageType: undefined },
      "melee attackers take fire damage ×0.3 magic for 30",
    ],
    [
      "frostArmour",
      {},
      "frost armour: shield of ×0.3 magic, defence ×1.3, chills melee attackers for 30",
    ],
    [
      "spearWall",
      {},
      "spear wall: the front row facing it deals ×0.75 in melee to its row, and foes moving in take a ×0.8 hit for 30",
    ],
    [
      "closeRanks",
      {},
      "closes ranks: takes 50% of each melee hit on allies next to it for 30",
    ],
    ["rally", {}, "rallies: healing received ×1.25 for 30"],
    [
      "setSpears",
      {},
      "sets spears: foes hitting its row in melee take a ×0.5 thrust back for 30",
    ],
    ["parry", {}, "parries the next melee hit and ripostes ×1 for 30"],
    ["disarm", {}, "disarms: fights with bare hands for 30"],
  ])(
    "given a %s status changed by %o, when it is summed up, then it reads: %s",
    (effect, more, text) => {
      const skill = statusSkill(effect, more);

      const summary = effectSummary(skill);

      expect(summary).toBe(text);
    },
  );

  it("given a status that hastens and does not stagger, when it is summed up, then only the haste follows it", () => {
    const skill = withEffect({
      type: "status",
      status: { ...base, effect: "taunt" },
      hasten: 0.2,
    });

    const summary = effectSummary(skill);

    expect(summary).toBe("taunts for 30, hastens 20%");
  });
});

describe("effectSummary of every other effect", () => {
  const ground = {
    ...(EFFECT.status as Extract<Skill["effect"], { type: "status" }>).status,
  };
  const creature = (name: string) => ({ name }) as Creature;

  it.each<[string, Skill, string]>([
    [
      "a ground on a row",
      withEffect({ type: "ground", ground }, { area: "row" }),
      "sets the ground alight: poison damage ×0.3 magic over 5 ticks on whoever stands there, row",
    ],
    [
      "a cleanse of a row",
      withEffect({ type: "cleanse" }, { area: "row" }),
      "removes harmful statuses and debuffs, row",
    ],
    [
      "a teleport",
      withEffect({ type: "teleport" }),
      "moves the caster to an empty cell on its side",
    ],
    [
      "a summon",
      withEffect({ type: "summon", creature: creature("Imp") }),
      "summons a Imp",
    ],
    [
      "a summon of one at a time",
      withEffect({ type: "summon", creature: creature("Imp"), limit: 1 }),
      "summons a Imp",
    ],
    [
      "a summon of three on either side",
      withEffect({
        type: "summon",
        creature: creature("Boulder"),
        limit: 3,
        anySide: true,
      }),
      "summons a Boulder, up to 3, either side",
    ],
    [
      "a shatter",
      withEffect({ type: "shatter", power: 1.2, element: "arcane" }),
      "shatters a boulder: arcane damage ×1.2 around it",
    ],
    [
      "a revive",
      withEffect({ type: "revive", power: 0.5 }),
      "revives with ×0.5 magic HP",
    ],
    [
      "a rescue",
      withEffect({ type: "rescue" }),
      "pulls an ally back, the caster takes its place",
    ],
    [
      "a sacrifice",
      withEffect(EFFECT.sacrifice),
      "gives up a summon: heals by its HP, magic ×1.5 for 100",
    ],
    [
      "a rewind",
      withEffect({ type: "rewind" }),
      "gives back the HP lost since its last turn",
    ],
    [
      "a shapeshift",
      withEffect({
        type: "shapeshift",
        form: {
          name: "Bear",
          weapon: { name: "Claws" } as Weapon,
          maxHp: 1.5,
          attack: 1.2,
          defence: 1.1,
        },
      }),
      "becomes a Bear until used again: Claws, max HP ×1.5, attack ×1.2, defence ×1.1, no other skills",
    ],
    [
      "a gain of nothing",
      withEffect({
        type: "modify",
        modifier: { ...EFFECT.modify.modifier, op: "add", value: 0 },
      }),
      "attack +0 for 100",
    ],
    [
      "a spell that jumps once",
      withEffect({ ...EFFECT.damage, chain: 0.5, jumps: 1 }),
      "fire damage ×1, jumps once to the weakest neighbour at 50%",
    ],
    [
      "a spell past cover",
      withEffect(EFFECT.damage, { ignoreCover: true }),
      "fire damage ×1, past cover",
    ],
  ])("given %s, when it is summed up, then it reads as said", (_, s, text) => {
    const summary = effectSummary(s);

    expect(summary).toBe(text);
  });
});

describe("skillProblems of sound and unsound skills", () => {
  const strike = (more: object, skill: Partial<Skill> = {}) =>
    withEffect({ type: "strike", power: 1, ...more }, skill);
  const groundSkill = (more: object) =>
    withEffect(
      {
        type: "ground",
        ground: {
          ...(EFFECT.status as Extract<Skill["effect"], { type: "status" }>)
            .status,
          ...more,
        },
      },
      { area: "row" },
    );

  it.each<[string, Skill]>([
    ["a strike at one enemy", strike({})],
    [
      "a wave strike from its caster",
      strike({}, { target: "self", area: "wave" }),
    ],
    ["a blinking strike at one enemy", strike({ blink: true })],
    ["a jumping strike at one enemy", strike({ chain: 0.5 })],
    ["a charging strike", strike({ advance: true })],
    ["a thrown strike", strike({ thrown: true })],
    ["an execution below a fifth", strike({ execute: 0.2 })],
    ["an execution just short of full", strike({ execute: 0.99 })],
    [
      "a jumping spell at one enemy",
      withEffect({ ...EFFECT.damage, chain: 0.5 }),
    ],
    ["a plain spell on a plus", withEffect(EFFECT.damage, { area: "plus" })],
    [
      "a front-row spell at an enemy",
      withEffect(EFFECT.damage, { frontRow: true }),
    ],
    ["a ground on a row", groundSkill({})],
    ["a ground of one tick", groundSkill({ ticks: 1 })],
    ["a ground of the shortest interval", groundSkill({ interval: 0.01 })],
    [
      "a shapeshift of its caster",
      withEffect({ type: "shapeshift", form: {} as never }, { target: "self" }),
    ],
  ])("given %s, when it is checked, then nothing is wrong", (_, s) => {
    const problems = skillProblems(s);

    expect(problems).toEqual([]);
  });

  it.each<[string, Skill, string]>([
    [
      "a wave strike at an enemy",
      strike({}, { area: "wave" }),
      "A wave starts from its caster: target self.",
    ],
    [
      "a blinking strike on a plus",
      strike({ blink: true }, { area: "plus" }),
      "A blink or a jump needs a single target.",
    ],
    [
      "a jumping strike on a plus",
      strike({ chain: 0.5 }, { area: "plus" }),
      "A blink or a jump needs a single target.",
    ],
    [
      "a strike that blinks and charges",
      strike({ blink: true, advance: true }),
      "A strike can blink or charge, not both.",
    ],
    [
      "a thrown strike that blinks",
      strike({ thrown: true, blink: true }),
      "A thrown strike can't blink or charge.",
    ],
    [
      "an execution on a plus",
      strike({ execute: 0.2 }, { area: "plus" }),
      "An execution needs a single target and a share of HP between 0 and 1.",
    ],
    [
      "an execution of no HP",
      strike({ execute: 0 }),
      "An execution needs a single target and a share of HP between 0 and 1.",
    ],
    [
      "an execution at full HP",
      strike({ execute: 1 }),
      "An execution needs a single target and a share of HP between 0 and 1.",
    ],
    [
      "a front-row spell at an ally with no other fault",
      withEffect(
        { type: "heal", power: 1 },
        { target: "ally", frontRow: true },
      ),
      "A front-row skill targets an enemy.",
    ],
    [
      "a ground with a padded blank name",
      groundSkill({ name: "  " }),
      "Name the ground.",
    ],
    [
      "a ground of no ticks",
      groundSkill({ ticks: 0 }),
      "A ground needs a duration.",
    ],
    [
      "a ground of no interval",
      groundSkill({ interval: 0 }),
      "A ground needs a duration.",
    ],
    [
      "a ground that heals",
      groundSkill({ effect: "heal" }),
      "A ground only deals damage for now.",
    ],
    [
      "a shapeshift aimed at an enemy",
      withEffect({ type: "shapeshift", form: {} as never }),
      "A shapeshift targets its caster.",
    ],
  ])(
    "given %s, when it is checked, then exactly that problem is reported",
    (_, s, problem) => {
      const problems = skillProblems(s);

      expect(problems).toEqual([problem]);
    },
  );
});
