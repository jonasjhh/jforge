// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PartyPanel } from "../PartyPanel";
import { at, battle } from "./runs";

afterEach(cleanup);

const text = () => screen.getByRole("region", { name: "Party" }).textContent;

describe("PartyPanel", () => {
  it("given a party on the road, when the panel shows, then it lists levels, gear, gold, items and the bag, with nothing to change", () => {
    const run = at([battle], {
      gold: 70,
      bag: ["accessory-ring"],
      items: { "item-ether": 2 },
    });

    render(<PartyPanel run={run} />);

    expect(text()).toContain("Phalanx · Level 3");
    expect(text()).toContain("Gear: Iron Sword, Chain Mail");
    expect(text()).toContain("70 gold");
    expect(text()).toContain("Items: Ether ×2");
    expect(text()).toContain("Bag: Swift Ring");
    expect(screen.queryAllByRole("combobox")).toEqual([]);
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  it("given experience for two levels, when the panel shows, then it says what waits in town", () => {
    const party = at([]).party.map((c, i) => ({ ...c, xp: i * 700 }));

    render(<PartyPanel run={at([battle], { party })} />);

    expect(screen.getAllByText(/in town$/).map((p) => p.textContent)).toEqual([
      "Can reach level 5 in town",
    ]);
  });

  it("given a member with no gear, skills or items, when the panel shows, then it says none", () => {
    const party = at([]).party.slice(0, 1);
    party[0] = { ...party[0]!, gear: {}, skills: [] };

    render(<PartyPanel run={at([battle], { party, items: {} })} />);

    expect(text()).toContain("Skills: none");
    expect(text()).toContain("Gear: none");
    expect(text()).toContain("Items: none");
    expect(text()).toContain("Bag: empty");
  });
});
