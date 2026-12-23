// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StartScreen } from "../StartScreen";
import { library } from "./runs";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("StartScreen", () => {
  it("given the start screen, when it shows, then it lists a hero of each base class", () => {
    render(<StartScreen library={library} onStart={() => {}} />);

    const lines = screen.getAllByRole("listitem").map((l) => l.textContent);

    expect(lines).toEqual([
      "Gareth Fighter · Level 1",
      "Linnet Scout · Level 1",
      "Pip Scholar · Level 1",
    ]);
  });

  it("given the start screen, when Set out is pressed, then a run starts on a new seed", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const onStart = vi.fn();
    render(<StartScreen library={library} onStart={onStart} />);

    fireEvent.click(screen.getByRole("button", { name: "Set out" }));

    expect(onStart).toHaveBeenCalledWith(500_000);
  });
});
