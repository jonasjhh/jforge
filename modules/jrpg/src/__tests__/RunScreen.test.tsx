// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MAX_PARTY_SIZE } from "@jforge/battle";
import {
  heroes,
  townName,
  type Encounter,
  type Reward,
  type Run,
} from "../../shared";
import { RunScreen } from "../RunScreen";
import { renderControlled } from "./controlled";
import { ally, at, battle, library, training } from "./runs";

afterEach(cleanup);

const play = (run: Run) =>
  renderControlled(run, (value, onChange) => (
    <RunScreen
      run={value}
      reward={null}
      onChange={onChange}
      onFight={() => {}}
      onAbandon={() => {}}
    />
  ));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const encounterPanel = () => screen.getByRole("region", { name: "Encounter" });

const find: Encounter = {
  kind: "gear",
  gearIds: ["accessory-ring", "weapon-bow"],
};
const fullParty = () =>
  heroes(library)
    .filter((c) => c.id !== "new")
    .slice(0, MAX_PARTY_SIZE)
    .map((c) => ({ ...c, level: 2, xp: 0 }));

describe("RunScreen", () => {
  it("given a road that splits, when a way is picked, then the party takes it and meets its stop", () => {
    const run = at([battle], {
      map: [
        [
          { encounter: battle, lane: 0, next: [] },
          { encounter: training, lane: 1, next: [] },
        ],
      ],
      path: [],
    });
    const played = play(run);
    expect(screen.getByText(/The road splits/)).toBeTruthy();

    fireEvent.click(button(/A quiet clearing: a place to train/));

    expect(played.current.path).toEqual([1]);
    expect(
      screen.getByText(/one of you gains a level's worth of experience/),
    ).toBeTruthy();
  });

  it("given a battle ahead, when the screen shows, then the enemies, the formation and the difficulty show", () => {
    play(at([battle]));

    expect(screen.getByRole("grid", { name: "Enemies ahead" })).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Formation" })).toBeTruthy();
    expect(screen.getByText(/Easy · 1 of 1/)).toBeTruthy();
  });

  it("given a battle ahead, when Fight is pressed, then the fight starts", () => {
    const onFight = vi.fn();
    render(
      <RunScreen
        run={at([battle])}
        reward={null}
        onChange={() => {}}
        onFight={onFight}
        onAbandon={() => {}}
      />,
    );

    fireEvent.click(button("Fight"));

    expect(onFight).toHaveBeenCalledOnce();
  });

  it("given training, when a member is trained, then they gain a level's worth of experience and the run moves on", () => {
    const played = play(at([training, battle]));

    fireEvent.click(button("Train Aldric"));

    expect(played.current.party.map((m) => m.xp)).toEqual([300, 0]);
    expect(played.current.position).toBe(1);
  });

  it("given a traveller and room in the party, when they are welcomed, then they join", () => {
    const played = play(at([ally, battle]));
    expect(screen.getByText(/offers to join you/)).toBeTruthy();

    fireEvent.click(button("Welcome Nell"));

    expect(played.current.party.map((m) => m.name)).toEqual([
      "Aldric",
      "Mira",
      "Nell",
    ]);
  });

  it("given a traveller, when the party moves on, then they don't join", () => {
    const played = play(at([ally, battle]));

    fireEvent.click(button("Move on"));

    expect(played.current.party).toHaveLength(2);
    expect(played.current.position).toBe(1);
  });

  it("given a traveller and a full party, when the screen shows, then they can only take someone's place", () => {
    play(at([ally, battle], { party: fullParty() }));

    expect(screen.getByText(/Your party is full/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Welcome Nell" })).toBeNull();
  });

  it("given a traveller and a full party, when they replace a member, then they take that member's place", () => {
    const full = fullParty();
    const played = play(at([ally, battle], { party: full }));

    fireEvent.click(button(`Replace ${full[0]!.name}`));

    expect(played.current.party.map((m) => m.id)).toEqual([
      "new",
      ...full.slice(1).map((m) => m.id),
    ]);
  });

  it("given found gear, when the screen shows, then the first piece is chosen", () => {
    play(at([find, battle]));

    const ring = screen.getByRole("radio", { name: /Swift Ring/ });

    expect(ring.getAttribute("aria-checked")).toBe("true");
  });

  it("given a ring found, when it is taken, then it is in the bag for town", () => {
    const played = play(at([find, battle]));
    expect(screen.getByText(/^Aldric, Mira can use it/)).toBeTruthy();

    fireEvent.click(button("Take it"));

    expect(played.current.bag).toEqual(["accessory-ring"]);
  });

  it("given a bow found that no one can use, when it is chosen, then it says so and can still be taken", () => {
    const played = play(at([find, battle]));

    fireEvent.click(screen.getByRole("radio", { name: /Short Bow/ }));
    expect(screen.getByText(/Nobody in the party can use it/)).toBeTruthy();
    fireEvent.click(button("Take it"));

    expect(played.current.bag).toEqual(["weapon-bow"]);
  });

  it("given a find with nothing of use, when the party moves on, then the run moves on", () => {
    const played = play(at([{ kind: "gear", gearIds: [] }, battle]));
    expect(screen.getByText("Nothing of use.")).toBeTruthy();

    fireEvent.click(button("Move on"));

    expect(played.current.position).toBe(1);
  });

  it("given a cleared level, when the party sets out from town, then the next level shows", () => {
    const run = at([]);
    const played = play(run);
    expect(screen.getByRole("heading", { name: townName(run) })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Map" })).toBeNull();

    fireEvent.click(button("Set out for level 2"));

    expect(played.current.depth).toBe(2);
    expect(screen.getByRole("heading", { name: "Level 2" })).toBeTruthy();
  });

  it("given a member with a level waiting, when the town shows, then it says so before they set out", () => {
    const party = at([]).party.map((c, i) => ({ ...c, xp: i * 300 }));

    play(at([], { party }));

    expect(screen.getByText("Can still level up: Mira.")).toBeTruthy();
  });

  it("given gold for one piece, when it is bought in town, then it is in the bag and can be sold again", () => {
    const played = play(
      at([], { gold: 60, stock: ["weapon-spear", "accessory-ring"] }),
    );

    fireEvent.click(button(/^Buy .*Spear.* for 60 gold$/));
    expect(played.current.bag).toEqual(["weapon-spear"]);
    expect((button(/^Buy Swift Ring/) as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.click(button(/^Sell .*Spear.* for 30 gold$/));

    expect(played.current).toMatchObject({ gold: 30, bag: [] });
  });

  it("given two potions and gold for one, when a third is bought, then the party carries the most it can", () => {
    const played = play(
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

  it("given an empty shop and bag, when the town shows, then it says so", () => {
    play(at([]));

    expect(screen.getByText("Sold out.")).toBeTruthy();
    expect(screen.getByText("The bag is empty.")).toBeTruthy();
  });

  it("given a defeated run, when the screen shows, then the party has fallen and the run can't be abandoned", () => {
    play(at([battle], { defeated: true }));

    expect(screen.getByText("The party has fallen")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Abandon run" })).toBeNull();
  });

  it.each([0, 1])(
    "given a defeated run, when New run button %i is pressed, then the run ends",
    (index) => {
      const onAbandon = vi.fn();
      render(
        <RunScreen
          run={at([battle], { defeated: true })}
          reward={null}
          onChange={() => {}}
          onFight={() => {}}
          onAbandon={onAbandon}
        />,
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "New run" })[index]!,
      );

      expect(onAbandon).toHaveBeenCalledOnce();
    },
  );

  it("given a battle just won, when the screen shows, then what it paid shows beside the next encounter", () => {
    const reward: Reward = {
      xp: 30,
      gold: 12,
      loot: library.gear.find((g) => g.id === "accessory-ring"),
    };

    render(
      <RunScreen
        run={at([battle, battle], { position: 1 })}
        reward={reward}
        onChange={() => {}}
        onFight={() => {}}
        onAbandon={() => {}}
      />,
    );

    const panel = screen.getByRole("region", { name: "Rewards" });
    expect(panel.textContent).toContain("Everyone gains 30 XP");
    expect(panel.textContent).toContain("The party gains 12 gold");
    expect(panel.textContent).toContain("Found Swift Ring");
    expect(encounterPanel()).toBeTruthy();
  });
});
