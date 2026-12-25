import { describe, expect, it } from "vitest";
import { canWear } from "@jforge/rules/core";
import { TOWN_NAMES, jrpgLibrary } from "@jforge/content/jrpg";
import {
  GEAR_PRICE,
  MAX_SKILLS,
  SHOP_GEAR,
  battleFor,
  buyAndWear,
  buyGear,
  canTrain,
  equippedSkills,
  gearOf,
  gearPrice,
  inTown,
  knownSkills,
  levelUp,
  roadOf,
  sellGear,
  sellPrice,
  spendPoint,
  startRun,
  stockOf,
  toggleSkill,
  townName,
  winBattle,
  type Encounter,
  type Run,
} from "../run";
import { levelWaiting } from "../progression";
import { pointsLeft } from "../talents";
import { gearTier, withGearTiers } from "../world";
import { ALDRIC, MIRA, pair } from "./pair";

const library = jrpgLibrary();
const battle: Encounter = {
  kind: "battle",
  difficulty: "easy",
  seed: 5,
  rank: "normal",
};

/** Aldric and Mira in town, or on the road to `encounters`. */
const at = (changes: Partial<Run> = {}, encounters: Encounter[] = []): Run => ({
  ...startRun(library, 1),
  party: pair(library),
  map: roadOf(encounters),
  position: 0,
  path: [0],
  ...changes,
});
/** A warrior at `level`, with the first two skills. */
const warrior = (level: number, xp = 0) => ({
  ...library.characters.find((c) => c.id === "hero-warrior")!,
  level,
  xp,
});
/** A warrior who has unlocked all five skills. */
const veteran = () => ({
  ...warrior(7),
  talents: {
    cleave: 2,
    "mighty-swing": 2,
    rend: 2,
    "war-cry": 1,
    execute: 1,
  },
});
const names = (run: Run) =>
  equippedSkills(run.library, run.party[0]!).map((s) => s.name);
const idOf = (run: Run, name: string) =>
  knownSkills(run.library, run.party[0]!).find((s) => s.name === name)!.id;
const FIRST_FOUR = ["Cleave", "Mighty Swing", "Rend", "War Cry"];

describe("arriving in town", () => {
  it("given a level's last battle, when it is won, then the party is in town with both gear shops full", () => {
    const { run } = winBattle(at({}, [battle]))!;

    expect(inTown(run)).toBe(true);
    const shops = (["blacksmith", "outfitter"] as const).map((shop) =>
      stockOf(run, shop).map((g) => g.slot),
    );
    expect(new Set(run.stock).size).toBe(2 * SHOP_GEAR);
    expect(shops.map((slots) => slots.length)).toEqual([SHOP_GEAR, SHOP_GEAR]);
    expect(shops[0]!.every((s) => s === "weapon" || s === "offHand")).toBe(
      true,
    );
    expect(shops[1]).not.toContain("weapon");
  });

  it("given a battle before the last, when it is won, then the shop is still empty", () => {
    const { run } = winBattle(at({}, [battle, battle]))!;

    expect(inTown(run)).toBe(false);
    expect(run.stock).toEqual([]);
  });

  it("given twenty runs, when they reach town, then someone in the party can use every piece in the shop", () => {
    const runs = Array.from(
      { length: 20 },
      (_, seed) => winBattle(at({ seed }, [battle]))!.run,
    );

    const useless = runs.flatMap((run) =>
      run.stock.filter(
        (id) =>
          !run.party.some((c) => canWear(run.library, c, gearOf(run, id)!)),
      ),
    );

    expect(useless).toEqual([]);
  });

  it("given towns after levels 1 and 3, when their shops are stocked, then the later one has better gear", () => {
    const tiers = [1, 3].map((depth) =>
      Math.min(
        ...winBattle(
          at({ depth, library: withGearTiers(library, depth) }, [battle]),
        )!.run.stock.map(gearTier),
      ),
    );

    expect(tiers).toEqual([0, 2]);
  });

  it("given two levels of one run, when their towns are named, then the names differ and are towns", () => {
    const named = [1, 2].map((depth) => townName(at({ depth })));

    expect(named[0]).not.toBe(named[1]);
    expect(TOWN_NAMES).toEqual(expect.arrayContaining(named));
  });
});

describe("trading", () => {
  it("given a plain and a Superior spear, when they are priced, then the Superior one costs three times as much and both sell for half", () => {
    const run = at();
    const [plain, superior] = ["weapon-spear", "weapon-spear+2"].map((id) =>
      gearOf(run, id)!,
    );

    const prices = [plain!, superior!].map((g) => [gearPrice(g), sellPrice(g)]);

    const price = GEAR_PRICE.weapon;
    expect(prices).toEqual([
      [price, price / 2],
      [price * 3, (price * 3) / 2],
    ]);
  });

  it("given just enough gold, when a piece is bought, then it is in the bag, off the shelf and paid for", () => {
    const run = at({
      gold: GEAR_PRICE.weapon,
      stock: ["accessory-ring", "weapon-spear"],
    });

    const after = buyGear(run, "weapon-spear");

    expect(after).toMatchObject({
      gold: 0,
      bag: ["weapon-spear"],
      stock: ["accessory-ring"],
    });
  });

  it.each([
    ["a coin short", { gold: GEAR_PRICE.weapon - 1, stock: ["weapon-spear"] }],
    ["with nothing like it in stock", { gold: 999, stock: [] }],
  ])(
    "given a party %s, when it buys a spear, then nothing changes",
    (_, changes) => {
      const run = at(changes);

      const after = buyGear(run, "weapon-spear");

      expect(after).toBe(run);
    },
  );

  it("given a two-handed weapon bought to wear, when it is put on over a sword and a shield, then both go in the bag", () => {
    const hero = warrior(3);
    const run = at({
      gold: 999,
      party: [
        { ...hero, gear: { weapon: "weapon-sword", offHand: "offhand-kite" } },
      ],
      stock: ["weapon-greatsword"],
    });

    const after = buyAndWear(run, "weapon-greatsword", hero.id);

    expect(after.party[0]!.gear).toEqual({ weapon: "weapon-greatsword" });
    expect(after.bag).toEqual(["weapon-sword", "offhand-kite"]);
    expect(after.gold).toBe(999 - GEAR_PRICE.weapon);
  });

  it("given a ring worn and the same ring bought to wear, when it is put on, then it goes on the other hand", () => {
    const [aldric, mira] = pair(library);
    const party = [{ ...aldric!, gear: { ring1: "accessory-ring" } }, mira!];
    const run = at({ gold: 999, party, stock: ["accessory-ring"] });

    const after = buyAndWear(run, "accessory-ring", ALDRIC);

    expect(after.party[0]!.gear).toEqual({
      ring1: "accessory-ring",
      ring2: "accessory-ring",
    });
    expect(after.bag).toEqual([]);
  });

  it.each([
    ["a shield for hands full of a halberd", "offhand-kite", ALDRIC, 999],
    ["a bow for someone who can't use it", "weapon-bow", ALDRIC, 999],
    ["a ring without the gold", "accessory-ring", ALDRIC, 1],
    ["a ring for a stranger", "accessory-ring", "nobody", 999],
  ])(
    "given %s, when it is bought to wear, then nothing is bought",
    (_, id, who, gold) => {
      const party = pair(library).map((c) => ({
        ...c,
        gear: { weapon: "weapon-bardiche" },
      }));
      const run = at({ gold, party, stock: [id] });

      const after = buyAndWear(run, id, who);

      expect(after).toBe(run);
    },
  );

  it("given two rings in the bag, when one is sold, then the other stays and the gold comes in", () => {
    const run = at({ gold: 1, bag: ["accessory-ring", "accessory-ring"] });

    const after = sellGear(run, "accessory-ring");

    expect(after.bag).toEqual(["accessory-ring"]);
    expect(after.gold).toBe(1 + GEAR_PRICE.ring / 2);
  });

  it("given a ring that isn't in the bag, when it is sold, then nothing changes", () => {
    const run = at();

    const after = sellGear(run, "accessory-ring");

    expect(after).toBe(run);
  });
});

describe("levelUp", () => {
  it("given experience for two levels and 10 more, when a member levels up, then only they gain both and keep the rest", () => {
    const run = at({ party: pair(library).map((c) => ({ ...c, xp: 710 })) });

    const after = levelUp(run, ALDRIC);

    expect(levelWaiting(run.party[0]!)).toBe(5);
    expect(after.party.map((c) => [c.level, c.xp])).toEqual([
      [5, 10],
      [3, 710],
    ]);
  });

  it("given too little experience, when a member levels up, then nothing changes", () => {
    const run = at({ party: pair(library).map((c) => ({ ...c, xp: 299 })) });

    const after = levelUp(run, ALDRIC);

    expect(after).toBe(run);
  });

  it("given a level gained, when the points are counted, then there is one more", () => {
    const run = at({ party: [warrior(2, 200)] });

    const after = levelUp(run, "hero-warrior");

    expect(pointsLeft(run.party[0]!)).toBe(1);
    expect(pointsLeft(after.party[0]!)).toBe(2);
  });
});

describe("spendPoint", () => {
  const spend = (run: Run, ...ids: string[]) =>
    ids.reduce((r, id) => spendPoint(r, "hero-warrior", id), run);

  it("given two points, when a skill is improved and the one below unlocked, then both show in battle and no point is left", () => {
    const run = at({ party: [warrior(3)] });

    const after = spend(run, "cleave", "rend");

    const [cleave, , rend] = equippedSkills(after.library, after.party[0]!);
    expect(cleave!.effect).toMatchObject({ power: 0.77 });
    expect(rend!.name).toBe("Rend");
    expect(pointsLeft(after.party[0]!)).toBe(0);
  });

  it("given four skills taken, when a fifth is unlocked, then it is known but stays behind", () => {
    const run = at({ party: [warrior(7)] });

    const after = spend(run, "cleave", "rend", "rend", "war-cry");
    const all = spend(after, "mighty-swing", "execute");

    expect(knownSkills(all.library, all.party[0]!)).toHaveLength(5);
    expect(names(all)).toEqual(FIRST_FOUR);
  });

  it("given a skill left behind, when it is improved, then it stays behind", () => {
    const run = at({ party: [warrior(2)] });
    const without = toggleSkill(run, "hero-warrior", "cleave");

    const after = spend(without, "cleave");

    expect(after.party[0]!.talents).toMatchObject({ cleave: 2 });
    expect(names(after)).toEqual(["Mighty Swing"]);
  });

  it.each([
    ["no point", warrior(1), "cleave"],
    ["a locked skill", warrior(5), "rend"],
  ])(
    "given %s, when spending is tried, then nothing changes",
    (_, member, skillId) => {
      const run = at({ party: [member] });

      const after = spend(run, skillId);

      expect(after).toBe(run);
    },
  );

  it("given one member with a point and one without, when the town asks who can train, then it is the first", () => {
    const [aldric, mira] = pair(library);
    const run = at({ party: [aldric!, { ...mira!, level: 1 }] });

    const who = canTrain(run);

    expect(who.map((c) => c.id)).toEqual([ALDRIC]);
  });
});

describe("the skills taken into battle", () => {
  it("given a warrior who knows five skills and chose none, when they fight, then they take the first four", () => {
    const run = at({ party: [veteran()] }, [battle]);

    const def = battleFor(run)!.placements[0]!.def;

    expect(knownSkills(run.library, run.party[0]!)).toHaveLength(5);
    expect(def.skills!.map((s) => s.name)).toEqual(FIRST_FOUR);
    expect(FIRST_FOUR).toHaveLength(MAX_SKILLS);
  });

  it("given four skills taken, when one is swapped for a fifth, then the fifth takes its place", () => {
    const run = at({ party: [veteran()] });
    const execute = idOf(run, "Execute");

    const without = toggleSkill(run, "hero-warrior", idOf(run, "Cleave"));
    const after = toggleSkill(without, "hero-warrior", execute);

    expect(names(after)).toEqual([
      "Mighty Swing",
      "Rend",
      "War Cry",
      "Execute",
    ]);
  });

  it("given four skills taken, when a fifth is added, then nothing changes", () => {
    const run = at({ party: [veteran()] });

    const after = toggleSkill(run, "hero-warrior", idOf(run, "Execute"));

    expect(after).toBe(run);
  });

  it("given a skill the member hasn't learned, when it is added, then nothing changes", () => {
    const run = at({ party: [warrior(1)] });

    const after = toggleSkill(run, "hero-warrior", "execute");

    expect(after).toBe(run);
  });

  it("given two members, when one changes skills, then the other keeps theirs", () => {
    const run = at();
    const first = equippedSkills(run.library, run.party[0]!)[0]!.id;

    const after = toggleSkill(run, ALDRIC, first);

    expect(after.party[0]!.skills).not.toContain(first);
    expect(after.party.find((c) => c.id === MIRA)).toBe(run.party[1]);
  });
});

describe("away from town", () => {
  const road = at(
    {
      gold: 999,
      bag: ["accessory-ring"],
      stock: ["weapon-spear"],
      party: pair(library).map((c) => ({ ...c, xp: 999 })),
    },
    [battle],
  );
  const skill = knownSkills(road.library, road.party[0]!)[0]!.id;

  it.each([
    ["gear is bought", (run: Run) => buyGear(run, "weapon-spear")],
    ["gear is sold", (run: Run) => sellGear(run, "accessory-ring")],
    ["a member levels up", (run: Run) => levelUp(run, ALDRIC)],
    ["a point is spent", (run: Run) => spendPoint(run, ALDRIC, skill)],
    ["skills are changed", (run: Run) => toggleSkill(run, ALDRIC, skill)],
  ])("given a run on the road, when %s, then nothing changes", (_, change) => {
    const after = change(road);

    expect(after).toBe(road);
  });

  it.each([
    ["levels up", (run: Run) => levelUp(run, "nobody")],
    ["changes skills", (run: Run) => toggleSkill(run, "nobody", skill)],
  ])("given a stranger, when they %s, then nothing changes", (_, change) => {
    const run = at();

    const after = change(run);

    expect(after).toBe(run);
  });
});
