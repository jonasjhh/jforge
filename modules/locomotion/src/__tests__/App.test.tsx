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
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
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

describe("locomotion App", () => {
  it("given the start screen, when a level is played, then its board and Start show", () => {
    render(<App />);

    fireEvent.click(button("1. Two stations"));

    expect(screen.getByRole("group", { name: "Railway" })).toBeTruthy();
    expect(button("Start")).toBeTruthy();
  });

  it("given Fast chosen and a level played, when the player goes back, then Fast is still chosen", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("radio", { name: "Fast" }));
    fireEvent.click(button("1. Two stations"));

    fireEvent.click(button("← Levels"));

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
    fireEvent.click(button("1. Two stations"));
    fireEvent.click(button(/^Switch at column 8, row 4/));
    fireEvent.click(button(/^Station A, west switch/));
    fireEvent.click(button("Start"));
    run(3);
    fireEvent.click(button(/^Station B, east switch/));

    run(20);

    expect(screen.getByRole("dialog", { name: "Level cleared" })).toBeTruthy();
    expect(screen.getByText("2 of 2 trains in")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /^Train/ })).toBeNull();
  });

  it("given a cleared level, when Levels is pressed in the result, then the start screen shows", () => {
    render(<App />);
    fireEvent.click(button("1. Two stations"));
    fireEvent.click(button(/^Switch at column 8, row 4/));
    fireEvent.click(button(/^Station A, west switch/));
    fireEvent.click(button("Start"));
    run(3);
    fireEvent.click(button(/^Station B, east switch/));
    run(20);

    fireEvent.click(button("Levels"));

    expect(screen.getByRole("radiogroup", { name: "Speed" })).toBeTruthy();
  });
});
