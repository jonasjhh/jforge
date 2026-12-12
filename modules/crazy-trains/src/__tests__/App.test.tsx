// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { App } from "../App";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "Audio",
    vi.fn(function Audio() {
      return { play: () => Promise.resolve(), pause: () => {} };
    }),
  );
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });

/** Runs the animation frames for `seconds`, 50 ms at a time. */
function run(seconds: number) {
  for (let t = 0; t < seconds; t += 0.05) {
    act(() => {
      vi.advanceTimersByTime(50);
    });
  }
}

/**
 * Plays level 1 to its last switch: down the middle at the start, round
 * train 2 at 3 s, back on east at 4 s, and A to through at 18 s, once
 * train 2 is in and train 1 must pass it to reach B.
 */
function solveLevel1() {
  fireEvent.click(button("1. Two stations"));
  fireEvent.click(button(/^Switch at column 6, row 2/));
  fireEvent.click(button("Start"));
  run(3);
  fireEvent.click(button(/^Switch at column 6, row 6/));
  run(1);
  fireEvent.click(button(/^Switch at column 6, row 2/));
  run(14);
  fireEvent.click(button(/^Station A/));
}

describe("crazy-trains App", () => {
  it("given the start screen, when a level is played, then its board and Start show", () => {
    render(<App />);

    fireEvent.click(button("1. Two stations"));

    expect(screen.getByRole("group", { name: "Railway" })).toBeTruthy();
    expect(button("Start")).toBeTruthy();
  });

  it("given sound on, when it is turned off, then Off is chosen and remembered", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("radio", { name: "Off" }));

    expect(
      screen.getByRole("radio", { name: "Off" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(localStorage.getItem("crazy-trains:sound")).toBe("off");
  });

  it("given Fast chosen and a level played, when the player goes back, then Fast is still chosen", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("radio", { name: "Fast" }));
    fireEvent.click(button("1. Two stations"));

    fireEvent.click(button("Back to levels"));

    expect(
      screen.getByRole("radio", { name: "Fast" }).getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("given level 1 started with every switch as it is, when the trains run, then they crash and Retry shows", () => {
    render(<App />);
    fireEvent.click(button("1. Two stations"));
    fireEvent.click(button("Start"));

    run(10);

    expect(screen.getByRole("img", { name: "Crash" })).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Crash" })).toBeTruthy();
    expect(
      screen.getByText(/^Trains 1 and 2 ran into each other\./),
    ).toBeTruthy();
  });

  it("given a crash, when Retry is pressed, then the level is ready again", () => {
    render(<App />);
    fireEvent.click(button("1. Two stations"));
    fireEvent.click(button("Start"));
    run(10);

    fireEvent.click(button("Retry"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button("Start")).toBeTruthy();
  });

  it("given level 1 solved by its switches, when the trains run, then both come in and the level is cleared", () => {
    render(<App />);
    solveLevel1();

    run(25);

    expect(screen.getByRole("dialog", { name: "Level cleared" })).toBeTruthy();
    expect(screen.getByText("2 of 2 trains in")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /^Train/ })).toBeNull();
  });

  it("given a cleared level, when Levels is pressed in the result, then the start screen shows", () => {
    render(<App />);
    solveLevel1();
    run(25);

    fireEvent.click(button("Levels"));

    expect(screen.getByRole("radiogroup", { name: "Speed" })).toBeTruthy();
  });
});
