import { describe, expect, it } from "vitest";
import { autobLibrary } from "@jforge/content/autob";
import { BENCH_SIZE, SHOP_SIZE } from "../shop";
import { dropFor, takeOff, wear } from "../gear";
import { buy, finishRound, sell, startRun, type Run } from "../run";
import type { OwnedUnit } from "../units";

const library = autobLibrary();
const phalanx = "autob-class-phalanx";
const mage = "autob-class-mage";
const rogue = "autob-class-rogue";
const dagger = "weapon-dagger";
const plate = "armour-cuirass";
const scale = "armour-scale";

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

  it("given plate in the stash and a Phalanx, when the Phalanx wears it, then it leaves the stash for the Phalanx's body slot", () => {
    const run = fresh({ bench: bench(unit("a")), stash: [plate] });

    const next = wear(run, "a", plate);

    expect(next?.stash).toEqual([]);
    expect(next?.bench[0]?.gear).toEqual({ body: plate });
  });

  it("given plate in the stash and a Mage, when the Mage wears it, then it is refused", () => {
    const run = fresh({ bench: bench(unit("a", mage)), stash: [plate] });

    const next = wear(run, "a", plate);

    expect(next).toBeNull();
  });

  it("given a Phalanx in scale mail, when it wears plate, then the scale mail goes back in the stash", () => {
    const run = fresh({
      board: [
        {
          unit: unit("a", phalanx, { body: scale }),
          position: { col: 0, row: 0 },
        },
      ],
      stash: [plate],
    });

    const next = wear(run, "a", plate);

    expect(next?.stash).toEqual([scale]);
    expect(next?.board[0].unit.gear).toEqual({ body: plate });
  });

  it("given a piece not in the stash, when a unit wears it, then it is refused", () => {
    const run = fresh({ bench: bench(unit("a")), stash: [] });

    const next = wear(run, "a", plate);

    expect(next).toBeNull();
  });
});

describe("takeOff", () => {
  it("given a Phalanx in plate, when its armour is taken off, then the plate goes back in the stash", () => {
    const run = fresh({ bench: bench(unit("a", phalanx, { body: plate })) });

    const next = takeOff(run, "a", "body");

    expect(next?.stash).toEqual([plate]);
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

  it("given a Phalanx in plate, when it is sold, then the plate goes back in the stash", () => {
    const run = fresh({ bench: bench(unit("a", phalanx, { body: plate })) });

    const next = sell(run, "a");

    expect(next?.stash).toEqual([plate]);
  });

  it("given two Phalanxes in armour, when a third is bought and they merge, then the kept copy keeps its armour and the other's goes in the stash", () => {
    const run = fresh({
      bench: bench(
        unit("a", phalanx, { body: plate }),
        unit("b", phalanx, { body: scale }),
      ),
    });

    const next = buy(run, 0)!;

    expect(next.bench[0]?.gear).toEqual({ body: plate });
    expect(next.stash).toEqual([scale]);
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
