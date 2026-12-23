// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { townName, type Run } from "../../shared";
import { VictoryScreen } from "../VictoryScreen";
import { at, battle } from "./runs";

afterEach(cleanup);

const show = (run: Run, onContinue = () => {}) =>
  render(
    <VictoryScreen
      run={run}
      reward={{ xp: 30, gold: 12 }}
      onContinue={onContinue}
    />,
  );

describe("VictoryScreen", () => {
  it("given a battle won with a level gathered, when the screen shows, then it says what was paid and who can level up", () => {
    const party = at([]).party.map((c, i) => ({ ...c, xp: i * 300 }));

    show(at([battle], { party, gold: 50 }));

    const text = screen.getByRole("region", { name: "Rewards" }).textContent;
    expect(text).toContain("Everyone gains 30 XP");
    expect(text).toContain("The party loots 12 gold and now has 50");
    expect(text).toContain("Ready to level up in town: Mira");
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
