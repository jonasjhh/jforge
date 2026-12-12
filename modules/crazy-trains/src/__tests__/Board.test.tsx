// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  LEVELS,
  isLocked,
  newGame,
  start,
  step,
  type Game,
  type Level,
} from "../../shared";
import { Board } from "../Board";

afterEach(cleanup);

const level = LEVELS[0];

/** The switches no level uses yet: a wye, a three-way and a slip. */
const pieces: Level = {
  id: "pieces",
  name: "Pieces",
  cols: 16,
  rows: 10,
  stations: [],
  pieces: [
    { kind: "wye", at: { col: 10, row: 1 }, stem: "S" },
    { kind: "threeway", at: { col: 10, row: 4 }, stem: "E" },
    { kind: "slip", at: { col: 7, row: 4 }, turn: ["W", "N"] },
  ],
  trains: [],
};

function show(game: Game) {
  const onFlip = vi.fn<(id: string) => void>();
  render(<Board game={game} onFlip={onFlip} />);
  return onFlip;
}

describe("crazy-trains Board", () => {
  it("given a new game, when the board shows, then every switch is a button that says how it is set", () => {
    const game = newGame(level, "normal");

    show(game);

    expect(screen.getAllByRole("button")).toHaveLength(
      game.network.switches.length,
    );
    expect(
      button(/^Switch at column 3, row 2/).getAttribute("aria-label"),
    ).toBe("Switch at column 3, row 2: straight on");
    expect(screen.queryByRole("button", { name: /^Station/ })).toBeNull();
  });

  it.each([
    ["10,1", 0, "Switch at column 11, row 2: turning west"],
    ["10,1", 1, "Switch at column 11, row 2: turning east"],
    ["10,4", 0, "Switch at column 11, row 5: straight on"],
    ["10,4", 2, "Switch at column 11, row 5: turning north"],
    ["7,4", 0, "Switch at column 8, row 5: crossing"],
    ["7,4", 1, "Switch at column 8, row 5: turning"],
  ])(
    "given a wye, three-way or slip switch %s set to %i, when the board shows, then it says %s",
    (id, setting, label) => {
      const game = newGame(pieces, "normal");
      const set = { ...game, switches: { ...game.switches, [id]: setting } };

      show(set);

      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    },
  );

  it("given a junction thrown, when the board shows, then its switch says which way it turns", () => {
    const game = newGame(level, "normal");
    const thrown = { ...game, switches: { ...game.switches, "2,1": 1 } };

    show(thrown);

    expect(
      button(/^Switch at column 3, row 2/).getAttribute("aria-label"),
    ).toBe("Switch at column 3, row 2: turning south");
  });

  it("given a switch, when it is clicked, then it is flipped", () => {
    const onFlip = show(newGame(level, "normal"));

    fireEvent.click(button(/^Switch at column 3, row 2/));

    expect(onFlip).toHaveBeenCalledWith("2,1");
  });

  it("given a switch, when Enter or Space is pressed on it, then it is flipped", () => {
    const onFlip = show(newGame(level, "normal"));
    const sw = button(/^Switch at column 3, row 2/);

    fireEvent.keyDown(sw, { key: "Enter" });
    fireEvent.keyDown(sw, { key: " " });
    fireEvent.keyDown(sw, { key: "a" });

    expect(onFlip).toHaveBeenCalledTimes(2);
  });

  it("given a train on a switch, when the board shows, then that switch is disabled and a free one is not", () => {
    let game = start(newGame(level, "normal"));
    const sw = game.network.switches.find((s) => s.id === "2,1")!;
    while (!isLocked(game, sw)) game = step(game, 0.05);

    show(game);

    expect(
      button(/^Switch at column 3, row 2/).getAttribute("aria-disabled"),
    ).toBe("true");
    expect(
      button(/^Switch at column 3, row 6/).getAttribute("aria-disabled"),
    ).toBe("false");
  });

  it("given a lost game, when the board shows, then the crash shows and no switch can be tabbed to", () => {
    const lost: Game = {
      ...start(newGame(level, "normal")),
      status: "lost",
      crash: {
        at: { x: 1.5, y: 4 },
        cause: { kind: "collision", trains: ["1", "2"] },
      },
    };

    show(lost);

    expect(screen.getByRole("img", { name: "Crash" })).toBeTruthy();
    expect(
      screen
        .getAllByRole("button")
        .every((b) => b.getAttribute("tabindex") === "-1"),
    ).toBe(true);
  });

  it("given trains with cars, when the board shows, then each train shows a locomotive and its cars in its target's colour", () => {
    const withCars = {
      ...level,
      trains: level.trains.map((t) => ({ ...t, cars: 2 })),
    };
    const game = step(start(newGame(withCars, "normal")), 1);

    const { container } = render(<Board game={game} onFlip={() => {}} />);

    expect(screen.getByRole("img", { name: "Train 1 to B" })).toBeTruthy();
    expect(container.querySelectorAll(".loco")).toHaveLength(2);
    expect(container.querySelectorAll(".car")).toHaveLength(4);
    expect(container.querySelector(".loco rect")?.getAttribute("fill")).toBe(
      "#ff9f3d",
    );
  });
});

const button = (name: RegExp) => screen.getByRole("button", { name });
