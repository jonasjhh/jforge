// @vitest-environment happy-dom
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { MAX_PARTY_SIZE } from "@jforge/battle";
import { heroes, type Encounter, type Run } from "../../shared";
import { RunScreen } from "../RunScreen";
import { renderControlled } from "./controlled";
import { ally, at, battle, library, training } from "./runs";

afterEach(cleanup);

type Props = ComponentProps<typeof RunScreen>;
/** The run's screen, with the party gone to the stop at hand. */
const play = (run: Run, changes: Partial<Props> = {}) =>
  renderControlled(run, (value, onChange) => (
    <RunScreen
      run={value}
      entered
      onEnter={onChange}
      onBack={() => {}}
      onChange={onChange}
      onFight={() => {}}
      onAbandon={() => {}}
      {...changes}
    />
  ));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const onMap = { entered: false };
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

const find: Encounter = {
  kind: "gear",
  gearIds: ["accessory-ring", "weapon-bow"],
};
const fullParty = () =>
  heroes(library)
    .filter((c) => c.id !== "new")
    .slice(0, MAX_PARTY_SIZE)
    .map((c) => ({ ...c, level: 2, xp: 0 }));

describe("RunScreen's map", () => {
  it("given a road that splits, when a way is picked, then the party goes to that stop", () => {
    const run = at([battle], {
      map: [
        [
          { encounter: battle, lane: 0, next: [] },
          { encounter: training, lane: 1, next: [] },
        ],
      ],
      path: [],
    });
    const played = play(run, onMap);
    expect(screen.getByText(/The road splits/)).toBeTruthy();

    fireEvent.click(button(/A quiet clearing: a place to train/));

    expect(played.current.path).toEqual([1]);
  });

  it.each([
    ["normal", "Tracks in the mud: a fight"],
    ["elite", "A dangerous road: a hard fight for double the gold"],
    ["boss", "The end of the road: the final battle"],
  ] as const)(
    "given a %s battle as the one way on, when it is picked, then the party goes to it as it stands",
    (rank, words) => {
      const onEnter = vi.fn();
      const run = at([{ ...battle, rank } as Encounter]);
      play(run, { ...onMap, onEnter });

      fireEvent.click(button(new RegExp(words)));

      expect(onEnter).toHaveBeenCalledWith(run);
    },
  );

  it("given a battle at hand, when the map shows, then neither the enemies nor the formation do", () => {
    play(at([battle]), onMap);

    expect(heading()).toBe("Level 1");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("button", { name: "Fight" })).toBeNull();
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
      play(at([battle], { defeated: true }), { onAbandon });

      fireEvent.click(
        screen.getAllByRole("button", { name: "New run" })[index]!,
      );

      expect(onAbandon).toHaveBeenCalledOnce();
    },
  );
});

describe("RunScreen's encounters", () => {
  it("given a battle ahead, when the screen shows, then the enemies, the formation and the difficulty show", () => {
    play(at([battle]));

    expect(screen.getByRole("grid", { name: "Enemies ahead" })).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Formation" })).toBeTruthy();
    expect(screen.getByText(/Easy · 1 of 1/)).toBeTruthy();
  });

  it("given a battle ahead, when Fight is pressed, then the fight starts", () => {
    const onFight = vi.fn();
    play(at([battle]), { onFight });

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

  it("given an encounter, when the way back is taken, then the map is asked for", () => {
    const onBack = vi.fn();
    play(at([battle]), { onBack });

    fireEvent.click(button("← Map"));

    expect(onBack).toHaveBeenCalledOnce();
    expect(screen.queryByRole("group", { name: "Map" })).toBeNull();
  });
});
