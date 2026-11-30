import { describe, expect, it } from "vitest";
import { autobLibrary } from "@jforge/content/autob";
import { BENCH_SIZE, SHOP_SIZE } from "../shop";
import { dropFor, slotFor, takeOff, wear, wornBy } from "../gear";
import { buy, finishRound, sell, startRun, type Run } from "../run";
import type { OwnedUnit } from "../units";

const library = autobLibrary();
const phalanx = "autob-class-phalanx";
const mage = "autob-class-mage";
const rogue = "autob-class-rogue";
const dagger = "weapon-dagger";
const mail = "armour-scale";
const jerkin = "armour-jerkin";
const wand = "weapon-wand";
const rod = "weapon-rod";
const orb = "offhand-orb";

const unit = (
  uid: string,
  characterId = phalanx,
  gear: OwnedUnit["gear"] = undefined,
): OwnedUnit => ({ uid, characterId, stars: 1, ...(gear ? { gear } : {}) });

const bench = (...units: OwnedUnit[]) =>
  Array.from({ length: BENCH_SIZE }, (_, i) => units[i] ?? null);

const fresh = (changes: Partial<Run> = {}): Run => ({
  ...startRun(library, 1),
  gold: 50,
  shop: Array.from({ length: SHOP_SIZE }, () => phalanx),
  ...changes,
});

describe("autob's gear", () => {
  it("given autob's library, when its gear is listed, then it holds only weapons, off hands, body armour and rings", () => {
    const kinds = new Set(library.gear.map((g) => g.slot));

    expect([...kinds].sort()).toEqual(["body", "offHand", "ring", "weapon"]);
  });
});

describe("wear", () => {
  it("given a ring in the stash and a unit, when the unit wears it, then it goes in the ring slot", () => {
    const ring = library.gear.find((g) => g.slot === "ring")!.id;
    const run = fresh({ bench: bench(unit("a")), stash: [ring] });

    const next = wear(run, "a", ring);

    expect(next?.bench[0]?.gear).toEqual({ ring1: ring });
  });

  it("given a ring in the stash and a unit, when it is put in the second ring slot, then it is refused, as autob has one", () => {
    const ring = library.gear.find((g) => g.slot === "ring")!.id;
    const run = fresh({ bench: bench(unit("a")), stash: [ring] });

    const next = wear(run, "a", ring, "ring2");

    expect(next).toBeNull();
  });

  it("given mail in the stash and a Phalanx, when the Phalanx wears it, then it leaves the stash for the Phalanx's body slot", () => {
    const run = fresh({ bench: bench(unit("a")), stash: [mail] });

    const next = wear(run, "a", mail);

    expect(next?.stash).toEqual([]);
    expect(next?.bench[0]?.gear).toEqual({ body: mail });
  });

  it("given mail in the stash and a Mage, when the Mage wears it, then it is refused", () => {
    const run = fresh({ bench: bench(unit("a", mage)), stash: [mail] });

    const next = wear(run, "a", mail);

    expect(next).toBeNull();
  });

  it("given a Phalanx in a leather jerkin, when it wears mail, then the leather jerkin goes back in the stash", () => {
    const run = fresh({
      board: [
        {
          unit: unit("a", phalanx, { body: jerkin }),
          position: { col: 0, row: 0 },
        },
      ],
      stash: [mail],
    });

    const next = wear(run, "a", mail);

    expect(next?.stash).toEqual([jerkin]);
    expect(next?.board[0].unit.gear).toEqual({ body: mail });
  });

  it("given a piece not in the stash, when a unit wears it, then it is refused", () => {
    const run = fresh({ bench: bench(unit("a")), stash: [] });

    const next = wear(run, "a", mail);

    expect(next).toBeNull();
  });
});

describe("takeOff", () => {
  it("given a Phalanx in mail, when its armour is taken off, then the mail goes back in the stash", () => {
    const run = fresh({ bench: bench(unit("a", phalanx, { body: mail })) });

    const next = takeOff(run, "a", "body");

    expect(next?.stash).toEqual([mail]);
    expect(next?.bench[0]?.gear).toEqual({});
  });
});

describe("gear on the run", () => {
  it("given a round won or lost, when the next round begins, then one piece of gear has dropped into the stash", () => {
    const run = fresh();

    const won = finishRound(run, true);
    const lost = finishRound(run, false);

    expect(won.stash).toHaveLength(1);
    expect(lost.stash).toHaveLength(1);
    expect(won.last?.drop).toBe(won.stash[0]);
  });

  it("given the same run and round, when the drop is drawn twice, then it is the same piece", () => {
    const run = fresh();

    expect(dropFor(run, 3)).toEqual(dropFor(run, 3));
  });

  it("given a Phalanx in mail, when it is sold, then the mail goes back in the stash", () => {
    const run = fresh({ bench: bench(unit("a", phalanx, { body: mail })) });

    const next = sell(run, "a");

    expect(next?.stash).toEqual([mail]);
  });

  it("given two Phalanxes in armour, when a third is bought and they merge, then the kept copy keeps its armour and the other's goes in the stash", () => {
    const run = fresh({
      bench: bench(
        unit("a", phalanx, { body: mail }),
        unit("b", phalanx, { body: jerkin }),
      ),
    });

    const next = buy(run, 0)!;

    expect(next.bench[0]?.gear).toEqual({ body: mail });
    expect(next.stash).toEqual([jerkin]);
  });
});

describe("dual wielding", () => {
  it("given a Rogue with a dagger in hand and another in the stash, when it wears the second, then it goes in the off hand", () => {
    const run = fresh({
      bench: bench(unit("a", rogue, { weapon: dagger })),
      stash: [dagger],
    });

    const next = wear(run, "a", dagger);

    expect(next?.bench[0]?.gear).toEqual({ weapon: dagger, offHand: dagger });
  });

  it("given a Phalanx with a weapon in hand, when it wears a dagger in the off hand, then it is refused", () => {
    const run = fresh({
      bench: bench(unit("a", phalanx, { weapon: "weapon-spear" })),
      stash: [dagger],
    });

    const next = wear(run, "a", dagger, "offHand");

    expect(next).toBeNull();
  });

  it("given a Rogue with two daggers, when the main hand is taken off, then both go back in the stash", () => {
    const run = fresh({
      bench: bench(unit("a", rogue, { weapon: dagger, offHand: dagger })),
      stash: [],
    });

    const next = takeOff(run, "a", "weapon");

    expect(next?.stash).toEqual([dagger, dagger]);
    expect(next?.bench[0]?.gear).toEqual({});
  });
});

describe("wear and takeOff, refused", () => {
  it.each([
    ["a stranger", "nobody", mail, "playing"],
    ["a piece the library lacks", "a", "armour-lost", "playing"],
    ["a run that is over", "a", mail, "won"],
  ] as const)(
    "given %s, when a unit wears stashed gear, then it is refused",
    (_, uid, piece, outcome) => {
      const run = fresh({
        bench: bench(unit("a")),
        stash: [piece],
        outcome,
      });

      const next = wear(run, uid, piece);

      expect(next).toBeNull();
    },
  );

  it.each([
    ["a stranger", "nobody", "body", "playing"],
    ["an empty slot", "a", "weapon", "playing"],
    ["a run that is over", "a", "body", "lost"],
  ] as const)(
    "given %s, when gear is taken off, then it is refused",
    (_, uid, slot, outcome) => {
      const run = fresh({
        bench: bench(unit("a", phalanx, { body: mail })),
        outcome,
      });

      const next = takeOff(run, uid, slot);

      expect(next).toBeNull();
    },
  );
});

describe("gear on units wherever they stand", () => {
  it("given a Mage and a Phalanx on the board, when the Phalanx wears mail, then only it changes", () => {
    const run = fresh({
      board: [
        { unit: unit("a", mage), position: { col: 0, row: 0 } },
        { unit: unit("b"), position: { col: 1, row: 0 } },
      ],
      stash: [mail],
    });

    const next = wear(run, "b", mail)!;

    expect(next.board.map((b) => b.unit.gear)).toEqual([
      undefined,
      { body: mail },
    ]);
  });

  it("given a unit behind empty bench places, when it wears mail, then it is found and wears it", () => {
    const run = fresh({
      bench: [null, null, unit("a"), unit("b")],
      stash: [mail],
    });

    const next = wear(run, "a", mail)!;

    expect(next.bench[2]?.gear).toEqual({ body: mail });
    expect(next.bench[3]).toBe(run.bench[3]);
  });
});

describe("two hands and the off hand", () => {
  const mageWith = (stash: string[]) =>
    fresh({
      bench: bench(
        unit("a", mage, {
          weapon: wand,
          offHand: orb,
          body: "armour-vestments",
        }),
      ),
      stash: [jerkin, ...stash, mail],
    });

  it("given a Mage with a wand and an orb, when it takes up a staff, then the wand and the orb go back in the stash after what stays there", () => {
    const run = mageWith([rod]);

    const next = wear(run, "a", rod)!;

    expect(next.bench[0]?.gear).toEqual({
      weapon: rod,
      body: "armour-vestments",
    });
    expect(next.stash).toEqual([jerkin, mail, wand, orb]);
  });

  it("given a Mage with a wand and an orb, when it takes up another wand, then the orb stays", () => {
    const run = mageWith([wand]);

    const next = wear(run, "a", wand)!;

    expect(next.bench[0]?.gear).toEqual({
      weapon: wand,
      offHand: orb,
      body: "armour-vestments",
    });
    expect(next.stash).toEqual([jerkin, mail, wand]);
  });

  it("given a Mage with a wand and an orb, when it puts on a ring, then the orb stays", () => {
    const run = mageWith(["accessory-might"]);

    const next = wear(run, "a", "accessory-might")!;

    expect(next.bench[0]?.gear?.offHand).toBe(orb);
    expect(next.stash).toEqual([jerkin, mail]);
  });

  it("given a Mage in no gear, when it takes up a staff, then it holds it", () => {
    const run = fresh({ bench: bench(unit("a", mage)), stash: [rod] });

    const next = wear(run, "a", rod)!;

    expect(next.bench[0]?.gear).toEqual({ weapon: rod });
    expect(next.stash).toEqual([]);
  });

  it("given a unit in no gear, when its weapon is taken off, then it is refused", () => {
    const run = fresh({ bench: bench(unit("a")) });

    const next = takeOff(run, "a", "weapon");

    expect(next).toBeNull();
  });

  it.each([
    ["its robe", "body", { weapon: wand, offHand: orb }, ["armour-vestments"]],
    ["its orb", "offHand", { weapon: wand, body: "armour-vestments" }, [orb]],
  ] as const)(
    "given a Mage with a wand, an orb and a robe, when %s is taken off, then the rest stays on",
    (_, slot, kept, stash) => {
      const run = mageWith([]);

      const next = takeOff({ ...run, stash: [] }, "a", slot)!;

      expect(next.bench[0]?.gear).toEqual(kept);
      expect(next.stash).toEqual(stash);
    },
  );
});

describe("slotFor and wornBy", () => {
  it.each([
    ["no weapon", undefined, "weapon"],
    ["a dagger in each hand", { weapon: dagger, offHand: dagger }, "weapon"],
    ["a dagger in the main hand", { weapon: dagger }, "offHand"],
  ] as const)(
    "given a Rogue with %s, when a dagger's slot is found, then it is the %s",
    (_, gear, slot) => {
      const run = fresh();
      const piece = library.gear.find((g) => g.id === dagger)!;

      const found = slotFor(run, unit("a", rogue, gear), piece);

      expect(found).toBe(slot);
    },
  );

  it("given a unit with an emptied slot, when its gear is listed, then only the pieces count", () => {
    const worn = wornBy(
      unit("a", phalanx, { weapon: dagger, body: undefined }),
    );

    expect(worn).toEqual([dagger]);
  });

  it("given forty rounds, when the drops are drawn, then most of the library's gear turns up", () => {
    const run = fresh();

    const drops = new Set(
      Array.from({ length: 40 }, (_, round) => dropFor(run, round)?.id),
    );

    expect(drops.size).toBeGreaterThan(library.gear.length / 2);
  });

  it("given a library with no gear, when the drop is drawn, then there is none", () => {
    const run = fresh();

    const drop = dropFor({ ...run, library: { ...run.library, gear: [] } }, 1);

    expect(drop).toBeUndefined();
  });
});
