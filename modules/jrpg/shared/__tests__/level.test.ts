import { describe, expect, it } from "vitest";
import { blankCharacter, type Library } from "@jforge/rules/core";
import { basicGear } from "@jforge/content/catalogue";
import { TRAVELLER_NAMES, jrpgLibrary } from "@jforge/content/jrpg";
import { FIND_ROWS, LANES, choices, generateLevel } from "../level";
import {
  EARLY_LENGTHS,
  LEVEL_LENGTH_SPREAD,
  MIN_LEVEL_LENGTH,
} from "../scaling";
import { isClass } from "../party";
import { startRun, type Encounter, type Run, type Stop } from "../run";
import { classStep } from "../paths";
import { withGearTiers } from "../world";

const library = jrpgLibrary();
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

/** The first map of full length. */
const FULL_MAP = EARLY_LENGTHS.length + 1;

/** The level a new run with `seed` would get at `depth`. */
const level = (seed: number, depth = 1, change?: (l: Library) => Library) => {
  const run = startRun(library, seed);
  const stocked = withGearTiers(run.library, depth);
  const world = change ? change(stocked) : stocked;
  return generateLevel(world, run.party, seed, depth);
};
const levels = (depth = 1, change?: (l: Library) => Library) =>
  SEEDS.map((seed) => level(seed, depth, change));
const everything = (map: Stop[][]): Encounter[] =>
  map.flat().map((stop) => stop.encounter);
const isFindRow = (row: Stop[]) =>
  row.some((stop) => stop.encounter.kind !== "battle");
/** Every piece of gear a level offers: in gear finds. */
const gearOf = (map: Stop[][]): string[] =>
  everything(map).flatMap((e) => (e.kind === "gear" ? e.gearIds : []));
const tierOf = (id: string) => Number(/\+(\d+)$/.exec(id)?.[1] ?? 0);
const share = (part: number, whole: number) => part / whole;
const basicIds = new Set(basicGear().map((g) => g.id));
/** The library with only the basic gear, at every tier. */
const basicOnly = (l: Library): Library => ({
  ...l,
  gear: l.gear.filter((g) => basicIds.has(g.id.replace(/\+\d$/, ""))),
});

describe("generateLevel's shape", () => {
  it("given forty seeds, when levels past the first maps are made, then both the shortest and the longest length come up", () => {
    const lengths = levels(FULL_MAP).map((map) => map.length);

    expect(Math.min(...lengths)).toBe(MIN_LEVEL_LENGTH);
    expect(Math.max(...lengths)).toBe(MIN_LEVEL_LENGTH + LEVEL_LENGTH_SPREAD);
  });

  it.each([
    [1, 5],
    [2, 7],
    [3, 9],
    [4, 11],
  ])(
    "given forty seeds, when map %i is made, then it is %i stops long and offers an ally in its first row of finds",
    (depth, length) => {
      const maps = levels(depth);

      const firstFinds = maps.map((map) => map.find(isFindRow)!);
      const allies = firstFinds.map(
        (row) => row.filter((s) => s.encounter.kind === "ally").length,
      );

      expect(new Set(maps.map((map) => map.length))).toEqual(new Set([length]));
      expect(new Set(allies)).toEqual(new Set([1]));
    },
  );

  it("given forty seeds, when levels are made, then the first and the last stop stand in the middle lane", () => {
    const ends = levels().flatMap((map) => [map[0]!, map.at(-1)!]);

    const lanes = new Set(ends.flat().map((stop) => stop.lane));

    expect(lanes).toEqual(new Set([Math.floor(LANES / 2)]));
  });

  it("given forty seeds, when levels are made, then about half the rows between have two stops", () => {
    const rows = levels().flatMap((map) => map.slice(1, -1));

    const two = rows.filter((row) => row.length === 2).length;

    expect(share(two, rows.length)).toBeGreaterThan(0.35);
    expect(share(two, rows.length)).toBeLessThan(0.65);
  });

  it("given forty seeds, when levels are made, then each road between the middle rows leads to every stop on the same or a neighbouring lane", () => {
    const wrong = levels().flatMap((map) =>
      map.slice(1, -2).flatMap((row, i) => {
        const there = map[i + 2]!;
        return row.filter((from) => {
          const near = there.flatMap((to, j) =>
            Math.abs(to.lane - from.lane) <= 1 ? [j] : [],
          );
          return JSON.stringify(from.next) !== JSON.stringify(near);
        });
      }),
    );

    expect(wrong).toEqual([]);
  });

  it("given forty seeds, when levels are made, then the first stop leads to every stop of the next row and every stop before the last leads to it", () => {
    const wrong = levels().flatMap((map) => {
      const out = map[1]!.map((_, i) => i);
      const before = map.at(-2)!;
      return [
        ...(map[0]![0]!.next.join() === out.join() ? [] : ["first"]),
        ...before.flatMap((stop) =>
          stop.next.join() === "0" ? [] : [`lane ${stop.lane}`],
        ),
      ];
    });

    expect(wrong).toEqual([]);
  });

  it("given one seed, when levels are made at two depths, then their roads differ", () => {
    const lanes = (map: Stop[][]) =>
      map.map((row) => row.map((stop) => stop.lane));

    const shallow = lanes(level(3, 1));
    const deep = lanes(level(3, 2));

    expect(deep).not.toEqual(shallow);
  });
});

describe("generateLevel's finds", () => {
  it("given forty seeds, when levels are made, then none has more find rows than allowed and some have that many", () => {
    const counts = levels(FULL_MAP).map((map) => map.filter(isFindRow).length);

    expect(Math.max(...counts)).toBe(FIND_ROWS);
  });

  it("given forty seeds, when levels are made, then finds come up right after the first battle and right before the last", () => {
    const maps = levels();

    const second = maps.filter((map) => isFindRow(map[1]!));
    const penultimate = maps.filter((map) => isFindRow(map.at(-2)!));

    expect(second.length).toBeGreaterThan(0);
    expect(penultimate.length).toBeGreaterThan(0);
  });

  it("given forty seeds, when levels are made, then about half the find rows have one battle beside the finds", () => {
    const rows = levels().flatMap((map) => map.filter(isFindRow));

    const fights = rows.map(
      (row) => row.filter((s) => s.encounter.kind === "battle").length,
    );
    const withFight = fights.filter((n) => n === 1).length;

    expect(Math.max(...fights)).toBe(1);
    expect(share(withFight, rows.length)).toBeGreaterThan(0.3);
    expect(share(withFight, rows.length)).toBeLessThan(0.7);
  });

  it("given forty seeds, when levels are made, then each kind of find comes up at most once more than another", () => {
    const spreads = levels().map((map) => {
      const kinds = everything(map).map((e) => e.kind);
      const counts = (["ally", "gear", "training"] as const).map(
        (k) => kinds.filter((kind) => kind === k).length,
      );
      return Math.max(...counts) - Math.min(...counts);
    });

    expect(Math.max(...spreads)).toBeLessThanOrEqual(1);
  });

  it("given forty seeds, when levels are made, then no find row offers the same kind of find twice", () => {
    const repeats = levels().flatMap((map) =>
      map.filter(isFindRow).flatMap((row) => {
        const kinds = row
          .map((stop) => stop.encounter.kind)
          .filter((kind) => kind !== "battle");
        return new Set(kinds).size === kinds.length ? [] : [kinds.join()];
      }),
    );

    expect(repeats).toEqual([]);
  });

  it("given a party of some of the class characters, when levels are made, then every ally offered is one of the others, none offered twice in a level", () => {
    const run = startRun(library, 1);
    const characters = run.library.characters.filter((c) =>
      isClass(run.library, c),
    );
    const guard = characters.find((c) => c.archetypeId === "class-guard")!;
    const party = [guard];
    const others = new Set(
      characters.filter((c) => c !== guard).map((c) => c.id),
    );

    const offers = SEEDS.map((seed) =>
      everything(generateLevel(run.library, party, seed, 3)).flatMap((e) =>
        e.kind === "ally" ? [e.character.id] : [],
      ),
    );

    expect(offers.flat().length).toBeGreaterThan(0);
    expect(offers.flat().every((id) => others.has(id))).toBe(true);
    expect(offers.every((ids) => new Set(ids).size === ids.length)).toBe(true);
  });

  it.each([
    [1, 0],
    [2, 0],
    [3, 1],
    [5, 1],
    [6, 2],
    [60, 2],
  ])(
    "given map %i, when its allies are looked at, then each has a class %i steps along the graph",
    (depth, step) => {
      const { library, party } = startRun(null, 1);

      const steps = SEEDS.flatMap((seed) =>
        everything(generateLevel(library, party, seed, depth)),
      ).flatMap((e) =>
        e.kind === "ally" ? [classStep(library, e.character.archetypeId)] : [],
      );

      expect(new Set(steps)).toEqual(new Set([step]));
    },
  );

  it("given a party holding every class character, when levels are made, then no two fresh allies in a level share a name", () => {
    const run = startRun(library, 1);
    const everyone = run.library.characters.filter((c) =>
      isClass(run.library, c),
    );

    const names = SEEDS.map((seed) =>
      everything(generateLevel(run.library, everyone, seed, 1)).flatMap((e) =>
        e.kind === "ally" ? [e.character.name] : [],
      ),
    );

    expect(names.some((n) => n.length > 1)).toBe(true);
    expect(names.every((n) => new Set(n).size === n.length)).toBe(true);
  });

  it("given a party holding every class character, when a level is made, then its allies are fresh travellers of a class with traveller names", () => {
    const run = startRun(library, 1);
    const everyone = run.library.characters.filter((c) =>
      isClass(run.library, c),
    );

    const allies = everything(
      generateLevel(run.library, everyone, 1, 2),
    ).flatMap((e) => (e.kind === "ally" ? [e.character] : []));

    expect(allies.length).toBeGreaterThan(0);
    expect(allies.map((c) => c.id)).toEqual(
      allies.map((_, i) => `ally-2-${i + 1}`),
    );
    expect(allies.every((c) => isClass(run.library, c))).toBe(true);
    expect(allies.every((c) => TRAVELLER_NAMES.includes(c.name))).toBe(true);
    expect(new Set(allies.map((c) => c.name)).size).toBe(allies.length);
  });

  it("given every traveller name already taken, when a level is made, then its fresh allies are named after their class", () => {
    const run = startRun(library, 1);
    const type = run.library.archetypes.find((a) => a.kind === "class")!;
    const namesakes = TRAVELLER_NAMES.map((name, i) => ({
      ...blankCharacter(`namesake-${i}`, type),
      name,
    }));
    const world = {
      ...run.library,
      characters: [...run.library.characters, ...namesakes],
    };
    const everyone = world.characters.filter((c) => isClass(world, c));

    const allies = everything(generateLevel(world, everyone, 1, 1)).flatMap(
      (e) => (e.kind === "ally" ? [e.character] : []),
    );
    const names = new Set(
      world.archetypes.filter((a) => a.kind === "class").map((a) => a.name),
    );

    expect(allies.length).toBeGreaterThan(0);
    expect(allies.every((c) => names.has(c.name))).toBe(true);
  });
});

describe("generateLevel's battles", () => {
  it("given forty seeds, when levels are made, then ordinary battles in the first third are easy and later ones normal", () => {
    const wrong = levels().flatMap((map) =>
      map.slice(0, -1).flatMap((row, i) =>
        row.flatMap((stop) => {
          const e = stop.encounter;
          if (e.kind !== "battle" || e.rank !== "normal") return [];
          const want = i < map.length / 3 ? "easy" : "normal";
          return e.difficulty === want ? [] : [e];
        }),
      ),
    );

    expect(wrong).toEqual([]);
  });

  it("given forty seeds, when levels are made, then about half the battle rows past the middle hold one elite and some levels have several", () => {
    const maps = levels(FULL_MAP);
    const late = (map: Stop[][]) =>
      map.filter(
        (row, i) =>
          i >= map.length / 2 && i < map.length - 1 && !isFindRow(row),
      );
    const elites = (row: Stop[]) =>
      row.filter(
        (s) => s.encounter.kind === "battle" && s.encounter.rank === "elite",
      ).length;

    const rows = maps.flatMap(late);
    const counts = rows.map(elites);
    const several = maps.filter(
      (map) => late(map).filter((row) => elites(row) > 0).length > 1,
    );

    expect(Math.max(...counts)).toBe(1);
    expect(
      share(counts.filter((n) => n === 1).length, rows.length),
    ).toBeGreaterThan(0.35);
    expect(
      share(counts.filter((n) => n === 1).length, rows.length),
    ).toBeLessThan(0.7);
    expect(several.length).toBeGreaterThan(0);
  });
});

describe("generateLevel's gear", () => {
  it("given forty seeds, when levels are made, then no gear offered is the basic gear heroes set out in", () => {
    const offered = levels().flatMap(gearOf);

    const basic = offered.filter((id) => basicIds.has(id.replace(/\+\d$/, "")));

    expect(offered.length).toBeGreaterThan(0);
    expect(basic).toEqual([]);
  });

  it("given forty seeds at depth one, when levels are made, then about seven in ten pieces of gear are plain, a quarter fine and a few superior", () => {
    const tiers = levels().flatMap(gearOf).map(tierOf);
    const of = (tier: number) =>
      share(tiers.filter((t) => t === tier).length, tiers.length);

    expect(of(0)).toBeGreaterThan(0.62);
    expect(of(0)).toBeLessThan(0.8);
    expect(of(1)).toBeGreaterThan(0.17);
    expect(of(1)).toBeLessThan(0.33);
    expect(of(2)).toBeGreaterThan(0.01);
    expect(of(2)).toBeLessThan(0.1);
  });

  it("given maps ever deeper, when their gear is looked at, then its lowest tier keeps rising", () => {
    const lowest = [1, 4, 9, 50, 99].map((depth) =>
      Math.min(...levels(depth).flatMap(gearOf).map(tierOf)),
    );

    expect(lowest).toEqual([0, 3, 4, 12, 22]);
  });

  it("given a library with only basic gear, when levels are made, then they have no gear finds", () => {
    const offered = levels(1, basicOnly).flatMap(gearOf);

    expect(offered).toEqual([]);
  });

  it("given a library with only basic gear, when levels are made, then elites and bosses still come up", () => {
    const ranked = levels(1, basicOnly)
      .flatMap(everything)
      .filter((e) => e.kind === "battle" && e.rank !== "normal");

    expect(ranked.length).toBeGreaterThan(0);
  });

  it("given a library with one plain piece and no tiers of it, when levels are made, then each gear find offers that piece alone", () => {
    const one = (l: Library): Library => {
      const plain = l.gear.find(
        (g) => !basicIds.has(g.id) && !/\+\d$/.test(g.id),
      )!;
      return { ...l, gear: [...basicOnly(l).gear, plain] };
    };

    const finds = levels(1, one)
      .flatMap(everything)
      .flatMap((e) => (e.kind === "gear" ? [e.gearIds] : []));

    expect(finds.length).toBeGreaterThan(0);
    expect(new Set(finds.map((ids) => ids.join()))).toHaveProperty("size", 1);
    expect(finds[0]).toHaveLength(1);
  });
});

describe("choices", () => {
  const stop = (next: number[], lane = 0): Stop => ({
    encounter: { kind: "training" },
    lane,
    next,
  });
  const run = (changes: Partial<Run>): Run => ({
    ...startRun(library, 1),
    map: [[stop([0, 2])], [stop([]), stop([], 1)]],
    position: 1,
    path: [0],
    defeated: false,
    ...changes,
  });

  it("given the roadside after a lost battle, when the ways on are listed, then there are none", () => {
    const lost = run({ defeated: true });

    const ways = choices(lost);

    expect(ways).toEqual([]);
  });

  it("given a road to a stop the next row lacks, when the ways on are listed, then only the stops that exist are offered", () => {
    const roadside = run({});

    const ways = choices(roadside);

    expect(ways).toEqual([0]);
  });
});
