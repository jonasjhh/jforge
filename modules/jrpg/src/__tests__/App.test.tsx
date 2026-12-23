// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  RUN_STORAGE_KEY,
  parseRun,
  startRun,
  townName,
  type Run,
} from "../../shared";
import { App } from "../App";
import { at, battle, library, training } from "./runs";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const saved = () => parseRun(localStorage.getItem(RUN_STORAGE_KEY));
const save = (run: Run) =>
  localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(run));
const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("jrpg App", () => {
  it("given the start screen, when Set out is pressed, then the first level shows and the run is saved", () => {
    render(<App />);

    fireEvent.click(button("Set out"));

    expect(screen.getByRole("heading", { name: "Level 1" })).toBeTruthy();
    expect(saved()?.depth).toBe(1);
  });

  it("given a battle entered before acting, when the party retreats, then the party is preparing again and the map is a step back", () => {
    save(startRun(library, 3));
    render(<App />);
    fireEvent.click(button(/a fight$/));
    fireEvent.click(button("Fight"));

    fireEvent.click(button("← Retreat"));

    expect(button("Fight")).toBeTruthy();
    fireEvent.click(button("← Map"));
    expect(screen.getByRole("heading", { name: "Level 1" })).toBeTruthy();
    expect(saved()?.defeated).toBe(false);
  });

  it("given a battle the party acted in, when giving up is not confirmed, then the battle stays", () => {
    save({ ...startRun(library, 3), committed: true });
    // happy-dom has no dialogs.
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    render(<App />);

    fireEvent.click(button("Give up"));

    expect(confirm).toHaveBeenCalledOnce();
    expect(button("Give up")).toBeTruthy();
  });

  it("given a battle the party acted in, when giving up is confirmed, then the run ends", () => {
    save({ ...startRun(library, 3), committed: true });
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    render(<App />);

    fireEvent.click(button("Give up"));

    expect(screen.getByText("The party has fallen")).toBeTruthy();
    expect(saved()?.defeated).toBe(true);
  });

  it("given a run, when it is abandoned, then the start screen shows and the save is gone", () => {
    save(startRun(library, 3));
    render(<App />);

    fireEvent.click(button("Abandon run"));

    expect(button("Set out")).toBeTruthy();
    expect(localStorage.getItem(RUN_STORAGE_KEY)).toBeNull();
  });

  // One test walks the whole cycle: each screen leads to the next.
  it("given a strong party before two fights and a clearing, when it plays to the next level, then the screens come in turn", () => {
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
    const run = at([battle, training, battle]);
    const party = run.party.map((c) => ({ ...c, level: 40 }));
    save({ ...run, party });
    render(<App />);
    const seen: string[] = [];
    const see = () => {
      seen.push(screen.getByRole("heading", { level: 1 }).textContent!);
    };
    const winFight = () => {
      see();
      fireEvent.click(button(/fight$/));
      see();
      fireEvent.click(button("Fight"));
      for (let i = 0; i < 600; i++) {
        const collect = screen.queryByRole("button", {
          name: "Collect rewards",
        });
        if (collect) {
          fireEvent.click(collect);
          break;
        }
        const target = screen.queryAllByRole("gridcell", { name: /^Attack / });
        if (target[0]) fireEvent.click(target[0]);
        else {
          const wait = screen.queryByRole("button", { name: "Defend" });
          if (wait) fireEvent.click(wait);
        }
        act(() => {
          vi.advanceTimersByTime(100);
        });
      }
      see();
    };

    winFight();
    fireEvent.click(button("Back to the map"));
    see();
    fireEvent.click(button(/a place to train$/));
    see();
    fireEvent.click(button("Train Aldric"));
    winFight();
    fireEvent.click(button(/^Enter /));
    see();
    fireEvent.click(button("Depart for level 2"));
    see();
    vi.useRealTimers();

    expect(seen).toEqual([
      ...["Level 1", "To arms", "Victory"],
      ...["Level 1", "A clearing"],
      ...["Level 1", "To arms", "Victory"],
      townName(run),
      "Level 2",
    ]);
  });
});
