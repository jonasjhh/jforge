// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { townName, type Reward, type Run } from "../../shared";
import { VictoryScreen } from "../VictoryScreen";
import { at, battle } from "./runs";

afterEach(cleanup);

const show = (
  run: Run,
  onContinue = () => {},
  reward: Reward = { xp: [30, 30], gold: 12 },
) =>
  render(<VictoryScreen run={run} reward={reward} onContinue={onContinue} />);

describe("VictoryScreen", () => {
  it("given a battle won with a level gathered, when the screen shows, then it says what was paid and who can level up", () => {
    const party = at([]).party.map((c, i) => ({ ...c, xp: i * 300 }));

    show(at([battle], { party, gold: 50 }));

    const text = screen.getByRole("region", { name: "Rewards" }).textContent;
    expect(text).toContain("Everyone gains 30 XP");
    expect(text).toContain("The party loots 12 gold and now has 50");
    expect(text).toContain("Ready to level up in town: Mira");
  });

  it("given members who learned different amounts, when the screen shows, then each has a line", () => {
    show(at([battle]), () => {}, { xp: [30, 24], gold: 12 });

    const lines = screen.getAllByRole("listitem").map((l) => l.textContent);

    expect(lines.slice(0, 2)).toEqual([
      "Aldric gains 30 XP",
      "Mira gains 24 XP",
    ]);
  });

  it.each([
    ["with road left", at([battle]), "Back to the map"],
    ["at its end", at([]), `Enter ${townName(at([]))}`],
  ])(
    "given a level %s, when the way on is taken, then the player goes on",
    (_, run, name) => {
      const onContinue = vi.fn();
      show(run, onContinue);

      fireEvent.click(screen.getByRole("button", { name }));

      expect(onContinue).toHaveBeenCalledOnce();
    },
  );
});
