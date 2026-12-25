// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import {
  startRun,
  townName,
  xpToNext,
  type Member,
  type Run,
} from "../../shared";
import { TownScreen } from "../TownScreen";
import { renderControlled } from "./controlled";
import { at, library } from "./runs";

afterEach(cleanup);

const visit = (run: Run, onAbandon = () => {}) =>
  renderControlled(run, (value, onChange) => (
    <TownScreen run={value} onChange={onChange} onAbandon={onAbandon} />
  ));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
/** In town, inside a building. */
const enter = (building: string, run: Run) => {
  const latest = visit(run);
  fireEvent.click(button(new RegExp(`^${building}`)));
  return latest;
};
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const slot = (label: string) =>
  screen.getByLabelText(label) as HTMLSelectElement;
const options = (label: string) =>
  Array.from(slot(label).options, (o) => o.textContent);

describe("the town square", () => {
  it("given a browser whose scrolling returns a promise, when a building is entered, then it opens at its top", () => {
    const scrollTo = vi.fn(() => Promise.resolve());
    vi.stubGlobal("scrollTo", scrollTo);
    visit(at([]));

    fireEvent.click(button(/^Inn/));
    vi.unstubAllGlobals();

    expect(heading()).toBe("Inn");
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it.each(["Blacksmith", "Outfitter", "Apothecary", "Inn", "Training hall"])(
    "given the square, when the %s is entered and left, then the party is inside and then on the square again",
    (building) => {
      const run = at([]);
      visit(run);
      expect(heading()).toBe(townName(run));

      fireEvent.click(button(new RegExp(`^${building}`)));
      const inside = heading();
      fireEvent.click(button("← Town square"));

      expect(inside).toBe(building);
      expect(heading()).toBe(townName(run));
    },
  );

  it("given a cleared level, when the party departs, then it is on the next level", () => {
    const run = visit(at([]));

    fireEvent.click(button("Depart for level 2"));

    expect(run.current.depth).toBe(2);
  });

  it("given a member with a level waiting, when the square shows, then the training hall says so", () => {
    const party = at([]).party.map((c, i) => ({ ...c, xp: i * 300 }));

    visit(at([], { party }));

    expect(button(/^Training hall/).textContent).toContain(
      "Can level up: Mira",
    );
  });

  it("given the square, when the run is abandoned, then it is asked to end", () => {
    const onAbandon = vi.fn();
    visit(at([]), onAbandon);

    fireEvent.click(button("Abandon run"));

    expect(onAbandon).toHaveBeenCalledOnce();
  });
});

describe("the gear shops", () => {
  it("given gold for one piece, when it is bought in town, then it is in the bag and can be sold again", () => {
    const played = enter(
      "Blacksmith",
      at([], { gold: 60, stock: ["weapon-spear", "weapon-axe"] }),
    );

    fireEvent.click(button(/^Buy .*Spear.* for 60 gold$/));
    expect(played.current.bag).toEqual(["weapon-spear"]);
    expect((button(/^Buy /) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button(/^Sell .*Spear.* for 30 gold$/));

    expect(played.current).toMatchObject({ gold: 30, bag: [] });
  });

  it("given a spear and gold for it, when it is bought for a member to wear, then they wear it and their sword is in the bag", () => {
    const run = at([], { gold: 60, stock: ["weapon-spear"] });
    const played = enter("Blacksmith", run);
    fireEvent.click(screen.getByLabelText(/^Buy and wear .*Spear/));

    fireEvent.click(button(/^Aldric takes off Iron Sword/));

    expect(played.current.party[0]!.gear.weapon).toBe("weapon-spear");
    expect(played.current).toMatchObject({ gold: 0, bag: ["weapon-sword"] });
  });

  it("given a ring, when the shop shows, then wearing it is offered to those with a free finger only with the gold for it", () => {
    const offered = [40, 39].map((gold) => {
      enter("Outfitter", at([], { gold, stock: ["accessory-ring"] }));
      const names = screen
        .queryAllByText("has nothing there")
        .map((s) => s.parentElement!.textContent);
      cleanup();
      return names;
    });

    expect(offered).toEqual([
      ["Aldric has nothing there", "Mira has nothing there"],
      [],
    ]);
  });

  it("given a spear and a ring in stock, when the shops are visited, then each has its own kind of gear", () => {
    const run = at([], { stock: ["weapon-spear", "accessory-ring"] });

    const wares = ["Blacksmith", "Outfitter"].map((shop) => {
      enter(shop, run);
      const names = screen
        .getAllByRole("button", { name: /^Buy / })
        .map((b) => b.getAttribute("aria-label"));
      cleanup();
      return names;
    });

    expect(wares).toEqual([
      [expect.stringContaining("Spear")],
      [expect.stringContaining("Swift Ring")],
    ]);
  });

  it("given an empty shop and bag, when the shop shows, then it says so", () => {
    enter("Outfitter", at([]));

    expect(screen.getByText("Sold out.")).toBeTruthy();
    expect(screen.getByText("The bag is empty.")).toBeTruthy();
  });
});

describe("the apothecary", () => {
  it("given two potions and gold for one, when a third is bought, then the party carries the most it can", () => {
    const played = enter(
      "Apothecary",
      at([], { gold: 25, items: { "item-healing-potion": 2 } }),
    );

    fireEvent.click(button("Buy Healing Potion for 25 gold"));

    expect(played.current).toMatchObject({
      gold: 0,
      items: { "item-healing-potion": 3 },
    });
    const buy = button("Buy Healing Potion for 25 gold") as HTMLButtonElement;
    expect(buy.disabled).toBe(true);
    expect(buy.textContent).toBe("Full");
  });
});

describe("the inn", () => {
  it("given a member wearing two pieces, when the panel shows, then their gear is folded away under a count", () => {
    enter("Inn", at([]));

    const fold = screen.getAllByText(/worn$/)[0]!.closest("details")!;

    expect(fold.open).toBe(false);
    expect(fold.querySelector("summary")!.textContent).toBe("Gear 2 / 14 worn");
    expect(fold.contains(slot("Aldric: Weapon"))).toBe(true);
  });

  it("given a party, when the panel shows, then each member's class, level, XP and proficiencies show", () => {
    enter("Inn", at([]));

    const lines = screen.getAllByText(/ · Level /, { selector: "span" });
    expect(lines.map((l) => l.textContent)).toEqual([
      `Phalanx · Level 3 · 0 / ${xpToNext(3)} XP`,
      `Sage · Level 3 · 0 / ${xpToNext(3)} XP`,
    ]);
    expect(screen.getAllByText(/^Uses: /).length).toBeGreaterThan(0);
  });

  it("given rings and a bow in the bag, when the panel shows, then a phalanx is offered only what they can wear", () => {
    enter(
      "Inn",
      at([], { bag: ["accessory-ring", "weapon-bow", "accessory-ring"] }),
    );

    expect(options("Aldric: Ring 1")).toEqual([
      "None",
      expect.stringMatching(/^Swift Ring \(/),
    ]);
    expect(options("Aldric: Weapon")).toEqual(["None", "Iron Sword"]);
  });

  it("given a ring in the bag, when a member puts it on, then they wear it and the bag is empty", () => {
    const run = enter("Inn", at([], { bag: ["accessory-ring"] }));

    fireEvent.change(slot("Mira: Ring 1"), {
      target: { value: "accessory-ring" },
    });

    expect(run.current.party[1]!.gear.ring1).toBe("accessory-ring");
    expect(run.current.bag).toEqual([]);
  });

  it("given worn armour, when its slot is set to none, then the armour goes in the bag", () => {
    const run = enter("Inn", at([]));

    fireEvent.change(slot("Aldric: Body"), { target: { value: "" } });

    expect(run.current.party[0]!.gear.body).toBeUndefined();
    expect(run.current.bag).toEqual(["armour-mail"]);
  });
});

describe("the training hall", () => {
  const gareth = { ...startRun(library, 1).party[0]!, level: 5 };

  it("given a member of the level to advance, when the square shows, then the training hall says so", () => {
    visit(at([], { party: [gareth] }));

    const sign = button(/^Training hall/).textContent;

    expect(sign).toContain("Can take on a new class: Gareth");
  });

  it("given a Scout at level 5, when the Archer is looked at and chosen, then all the skills to come are listed and the button reads well", () => {
    const linnet = { ...startRun(library, 1).party[1]!, level: 5 };
    enter("Training hall", at([], { party: [linnet] }));

    fireEvent.click(button(/^Archer/));

    expect(button(/^Archer/).textContent).toBe(
      "Archer Aimed Shot, Pinning Shot, Volley, Quick Shot, Fire Arrow",
    );
    expect(button("Make Linnet an Archer")).toBeDefined();
  });

  it("given a Fighter at level 5, when a class is chosen and taken on, then they are of it and the choice is gone", () => {
    const run = enter("Training hall", at([], { party: [gareth] }));
    fireEvent.click(button(/^Guard/));
    expect(run.current.party[0]!.archetypeId).toBe("class-fighter");

    fireEvent.click(button("Make Gareth a Guard"));

    expect(run.current.party[0]!.archetypeId).toBe("class-guard");
    expect(
      screen.queryByRole("group", { name: "Gareth: new class" }),
    ).toBeNull();
  });

  it("given experience for a level, when a member levels up, then they gain it and the button is gone", () => {
    const party = at([]).party.map((c) => ({ ...c, xp: 300 }));
    const run = enter("Training hall", at([], { party }));

    fireEvent.click(
      screen.getByRole("button", { name: "Level Aldric up to 4" }),
    );

    expect(run.current.party.map((c) => c.level)).toEqual([4, 3]);
    expect(screen.queryByRole("button", { name: /Level Aldric/ })).toBeNull();
  });

  const hero = library.characters.find((c) => c.id === "hero-warrior")!;
  const train = (changes: Partial<Member> & { level: number }) =>
    enter("Training hall", at([], { party: [{ ...hero, xp: 0, ...changes }] }));
  const disabled = (name: string | RegExp) =>
    (button(name) as HTMLButtonElement).disabled;

  it("given a member with a point, when the square shows, then the training hall says so", () => {
    visit(at([], { party: [{ ...hero, level: 2, xp: 0 }] }));

    const sign = button(/^Training hall/).textContent;

    expect(sign).toContain(`Talent points to spend: ${hero.name}`);
  });

  it("given two points, when a skill is improved and the next one unlocked, then the tree shows both and no points", () => {
    const run = train({ level: 3 });
    fireEvent.click(button(/^Rend/));
    expect(screen.getByRole("region", { name: "Rend" }).textContent).toContain(
      "Opens once Cleave is at level 2.",
    );

    fireEvent.click(button(/^Cleave/));
    fireEvent.click(button("Improve Cleave (1 point)"));
    fireEvent.click(button(/^Rend/));
    fireEvent.click(button("Unlock Rend (1 point)"));

    expect(run.current.party[0]!.talents).toEqual({
      cleave: 2,
      "mighty-swing": 1,
      rend: 1,
    });
    expect(button(/^Cleave/).textContent).toContain("Level 2 · in battle");
    expect(screen.getByText("0 talent points to spend")).toBeDefined();
    expect(disabled("Improve Rend (1 point)")).toBe(true);
  });

  it("given a skill improved before, when it is looked at, then it says what it does now and next", () => {
    train({ level: 3, talents: { cleave: 2, "mighty-swing": 1 } });

    fireEvent.click(button(/^Cleave/));

    const text = screen.getByRole("region", { name: "Cleave" }).textContent;
    expect(text).toContain("Now: Skill level 2: weapon strike ×0.77");
    expect(text).toContain("Next: Skill level 3: weapon strike ×0.84");
  });

  it("given a skill at its highest level, when it is looked at, then there is nothing to improve", () => {
    train({ level: 30, talents: { cleave: 10, "mighty-swing": 1 } });

    fireEvent.click(button(/^Cleave/));

    expect(screen.getByText(/^As good as it gets/)).toBeDefined();
    expect(screen.queryByRole("button", { name: /Improve/ })).toBeNull();
  });

  it("given an Enchanter, when the skill at the foot of the tree is looked at, then it says what it waits for", () => {
    train({ archetypeId: "class-enchanter", level: 10 });

    fireEvent.click(button(/^Prolong/));

    expect(
      screen.getByText("Opens once 2 branches are unlocked to the end."),
    ).toBeDefined();
  });

  it("given five skills known and four taken, when one is left out, then the fifth can be taken instead", () => {
    const run = train({
      level: 7,
      talents: {
        cleave: 2,
        "mighty-swing": 2,
        rend: 2,
        "war-cry": 1,
        execute: 1,
      },
    });
    fireEvent.click(button(/^Execute/));
    expect(disabled("Take into battle")).toBe(true);

    fireEvent.click(button(/^Cleave/));
    fireEvent.click(button("Leave out of battle"));
    fireEvent.click(button(/^Execute/));
    fireEvent.click(button("Take into battle"));

    expect(run.current.party[0]!.skills).toEqual([
      "mighty-swing",
      "rend",
      "war-cry",
      "execute",
    ]);
    expect(button("Leave out of battle")).toBeDefined();
  });
});
