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

describe("locomotion Board", () => {
  it("given a new game, when the board shows, then every switch is a button that says how it is set", () => {
    const game = newGame(level, "normal");

    show(game);

    expect(screen.getAllByRole("button")).toHaveLength(
      game.network.switches.length,
    );
    expect(
      button(/^Switch at column 6, row 2/).getAttribute("aria-label"),
    ).toBe("Switch at column 6, row 2: straight on");
    expect(button(/^Station A, west switch/).getAttribute("aria-label")).toBe(
      "Station A, west switch: through",
    );
  });

  it("given a junction thrown, when the board shows, then its switch says which way it turns", () => {
    const game = newGame(level, "normal");
    const thrown = { ...game, switches: { ...game.switches, "5,1,W": 1 } };

    show(thrown);

    expect(
      button(/^Switch at column 6, row 2/).getAttribute("aria-label"),
    ).toBe("Switch at column 6, row 2: turning south");
  });

  it("given a station switch thrown, when the board shows, then it says the train goes into the platform", () => {
    const game = newGame(level, "normal");
    const thrown = { ...game, switches: { ...game.switches, "2,1,W": 1 } };

    show(thrown);

    expect(button(/^Station A, west switch/).getAttribute("aria-label")).toBe(
      "Station A, west switch: into the platform",
    );
  });

  it("given a switch, when it is clicked, then it is flipped", () => {
    const onFlip = show(newGame(level, "normal"));

    fireEvent.click(button(/^Switch at column 6, row 2/));

    expect(onFlip).toHaveBeenCalledWith("5,1,W");
  });

  it("given a switch, when Enter or Space is pressed on it, then it is flipped", () => {
    const onFlip = show(newGame(level, "normal"));
    const sw = button(/^Switch at column 6, row 2/);

    fireEvent.keyDown(sw, { key: "Enter" });
    fireEvent.keyDown(sw, { key: " " });
    fireEvent.keyDown(sw, { key: "a" });

    expect(onFlip).toHaveBeenCalledTimes(2);
  });

  it("given a train on a switch's points, when the board shows, then that switch is disabled", () => {
    show(newGame(level, "normal"));

    expect(
      button(/^Station A, east switch/).getAttribute("aria-disabled"),
    ).toBe("true");
    expect(
      button(/^Station A, west switch/).getAttribute("aria-disabled"),
    ).toBe("false");
  });

  it("given a lost game, when the board shows, then the crash shows and no switch can be tabbed to", () => {
    const lost: Game = {
      ...start(newGame(level, "normal")),
      status: "lost",
      crash: { x: 7.5, y: 3 },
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
