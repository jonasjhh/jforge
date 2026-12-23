// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Player } from "../../shared";
import { PhasePanel } from "../PhasePanel";

afterEach(cleanup);

const player = (id: string, name: string): Player => ({
  id,
  name,
  total: 20,
  handicap: 0,
  rounds: [],
  out: false,
});

it("given sudden death, when every putt is entered, then those who hit are sent", () => {
  const send = vi.fn();
  render(
    <PhasePanel
      revision={1}
      send={send}
      tournament={{
        players: [player("p1", "Kari"), player("p2", "Ola")],
        phase: { name: "suddenDeath", playerIds: ["p1", "p2"], distance: 6 },
        round: 6,
        duel: 1,
        jackpot: 0,
        bounty: null,
        nextId: 3,
      }}
    />,
  );
  const [kariHits, , , olaMisses] = screen.getAllByRole("radio");
  const register = screen.getByRole("button", { name: "Registrer omgangen" });

  fireEvent.click(kariHits);
  const early = register.matches(":disabled");
  fireEvent.click(olaMisses);
  fireEvent.click(register);

  expect(screen.getByText("Sudden Death: 6 m")).toBeTruthy();
  expect(early).toBe(true);
  expect(send).toHaveBeenCalledWith({ type: "suddenDeath", hits: ["p1"] });
});
