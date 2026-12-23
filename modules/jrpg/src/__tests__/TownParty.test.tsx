// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { xpToNext, type Run } from "../../shared";
import { TownParty } from "../TownParty";
import { renderControlled } from "./controlled";
import { at, library } from "./runs";

afterEach(cleanup);

const show = (run: Run) =>
  renderControlled(run, (value, onChange) => (
    <TownParty run={value} onChange={onChange} />
  ));
const slot = (label: string) =>
  screen.getByLabelText(label) as HTMLSelectElement;
const options = (label: string) =>
  Array.from(slot(label).options, (o) => o.textContent);

describe("TownParty", () => {
  it("given a member wearing two pieces, when the panel shows, then their gear is folded away under a count", () => {
    show(at([]));

    const fold = screen.getAllByText(/worn$/)[0]!.closest("details")!;

    expect(fold.open).toBe(false);
    expect(fold.querySelector("summary")!.textContent).toBe("Gear 2 / 14 worn");
    expect(fold.contains(slot("Aldric: Weapon"))).toBe(true);
  });

  it("given a party, when the panel shows, then each member's class, level, XP and proficiencies show", () => {
    show(at([]));

    const lines = screen.getAllByText(/ · Level /, { selector: "span" });
    expect(lines.map((l) => l.textContent)).toEqual([
      `Phalanx · Level 3 · 0 / ${xpToNext(3)} XP`,
      `Sage · Level 3 · 0 / ${xpToNext(3)} XP`,
    ]);
    expect(screen.getAllByText(/^Uses: /).length).toBeGreaterThan(0);
  });

  it("given rings and a bow in the bag, when the panel shows, then a phalanx is offered only what they can wear", () => {
    show(at([], { bag: ["accessory-ring", "weapon-bow", "accessory-ring"] }));

    expect(options("Aldric: Ring 1")).toEqual([
      "None",
      expect.stringMatching(/^Swift Ring \(/),
    ]);
    expect(options("Aldric: Weapon")).toEqual(["None", "Iron Sword"]);
  });

  it("given a ring in the bag, when a member puts it on, then they wear it and the bag is empty", () => {
    const run = show(at([], { bag: ["accessory-ring"] }));

    fireEvent.change(slot("Mira: Ring 1"), {
      target: { value: "accessory-ring" },
    });

    expect(run.current.party[1]!.gear.ring1).toBe("accessory-ring");
    expect(run.current.bag).toEqual([]);
  });

  it("given worn armour, when its slot is set to none, then the armour goes in the bag", () => {
    const run = show(at([]));

    fireEvent.change(slot("Aldric: Body"), { target: { value: "" } });

    expect(run.current.party[0]!.gear.body).toBeUndefined();
    expect(run.current.bag).toEqual(["armour-mail"]);
  });

  it("given experience for a level, when a member levels up, then they gain it and the button is gone", () => {
    const party = at([]).party.map((c) => ({ ...c, xp: 300 }));
    const run = show(at([], { party }));

    fireEvent.click(
      screen.getByRole("button", { name: "Level Aldric up to 4" }),
    );

    expect(run.current.party.map((c) => c.level)).toEqual([4, 3]);
    expect(screen.queryByRole("button", { name: /Level Aldric/ })).toBeNull();
  });

  it("given a warrior who knows five skills, when one is left out, then the fifth can be taken instead", () => {
    const hero = library.characters.find((c) => c.id === "hero-warrior")!;
    const run = show(at([], { party: [{ ...hero, level: 4, xp: 0 }] }));
    const skill = (name: RegExp) =>
      screen.getByRole("button", { name }) as HTMLButtonElement;
    expect(skill(/^Execute/).disabled).toBe(true);

    fireEvent.click(skill(/^Cleave/));
    fireEvent.click(skill(/^Execute/));

    expect(run.current.party[0]!.skills).toHaveLength(4);
    expect(skill(/^Execute/).getAttribute("aria-pressed")).toBe("true");
    expect(skill(/^Cleave/).disabled).toBe(true);
  });
});
