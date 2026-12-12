// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LEVELS, newGame, start, step, type Game } from "../../shared";
import { Board } from "../Board";

afterEach(cleanup);

const level = LEVELS[0];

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
      button(/^Switch at column 6, row 2/).getAttribute("aria-label"),
    ).toBe("Switch at column 6, row 2: straight on");
    expect(button(/^Station A/).getAttribute("aria-label")).toBe(
      "Station A: into the platform",
    );
  });

  it.each([
    ["10,1", 0, "Switch at column 11, row 2: turning west"],
    ["10,1", 1, "Switch at column 11, row 2: turning east"],
    ["10,4", 0, "Switch at column 11, row 5: straight on"],
    ["10,4", 2, "Switch at column 11, row 5: turning north"],
    ["7,4", 0, "Switch at column 8, row 5: crossing"],
    ["7,4", 1, "Switch at column 8, row 5: turning"],
  ])(
    "given level 2's switch %s set to %i, when the board shows, then it says %s",
    (id, setting, label) => {
      const game = newGame(LEVELS[1], "normal");
      const set = { ...game, switches: { ...game.switches, [id]: setting } };

      show(set);

      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    },
  );

  it("given a junction thrown, when the board shows, then its switch says which way it turns", () => {
    const game = newGame(level, "normal");
    const thrown = { ...game, switches: { ...game.switches, "5,1": 1 } };

    show(thrown);

    expect(
      button(/^Switch at column 6, row 2/).getAttribute("aria-label"),
    ).toBe("Switch at column 6, row 2: turning south");
  });

  it("given a station switch thrown, when the board shows, then it says trains go through", () => {
    const game = newGame(level, "normal");
    const thrown = { ...game, switches: { ...game.switches, "2,1": 0 } };

    show(thrown);

    expect(button(/^Station A/).getAttribute("aria-label")).toBe(
      "Station A: through",
    );
  });

  it("given a switch, when it is clicked, then it is flipped", () => {
    const onFlip = show(newGame(level, "normal"));

    fireEvent.click(button(/^Switch at column 6, row 2/));

    expect(onFlip).toHaveBeenCalledWith("5,1");
  });

  it("given a switch, when Enter or Space is pressed on it, then it is flipped", () => {
    const onFlip = show(newGame(level, "normal"));
    const sw = button(/^Switch at column 6, row 2/);

    fireEvent.keyDown(sw, { key: "Enter" });
    fireEvent.keyDown(sw, { key: " " });
    fireEvent.keyDown(sw, { key: "a" });

    expect(onFlip).toHaveBeenCalledTimes(2);
  });

  it("given a train on a station, when the board shows, then its switch is disabled and a free one is not", () => {
    show(newGame(level, "normal"));

    expect(button(/^Station A/).getAttribute("aria-disabled")).toBe("true");
    expect(
      button(/^Switch at column 6, row 2/).getAttribute("aria-disabled"),
    ).toBe("false");
  });

  it("given a lost game, when the board shows, then the crash shows and no switch can be tabbed to", () => {
    const lost: Game = {
      ...start(newGame(level, "normal")),
      status: "lost",
      crash: {
        at: { x: 7.5, y: 3 },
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
