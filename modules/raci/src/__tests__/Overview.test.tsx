// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { OverviewEntry } from "../../shared";
import { HomeScreen } from "../HomeScreen";

const entry = (code: string, more: Partial<OverviewEntry>): OverviewEntry => ({
  code,
  status: "playing",
  round: 3,
  players: ["Kari", "Ola"],
  winner: null,
  changed: 1,
  ...more,
});

let entries: OverviewEntry[];
/** What the server answers instead of doing it. */
let status: number | null;
const server = vi.fn(async (url: string, init: RequestInit) => {
  if (status) return new Response(null, { status });
  if (init.method !== "DELETE") return Response.json(entries);
  entries = entries.filter((e) => !url.endsWith(e.code));
  return new Response(null, { status: 204 });
});
const deletions = () =>
  server.mock.calls.filter(([, init]) => init.method === "DELETE");

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) =>
  act(async () => void fireEvent.click(button(name)));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** The home screen of a phone that has the PIN. */
async function open(onOpen = vi.fn()) {
  localStorage.setItem("raci:pin", "blåbær");
  await act(async () => void render(<HomeScreen onOpen={onOpen} />));
}

beforeEach(() => {
  entries = [
    entry("AAAAA", { status: "finished", winner: "Ola" }),
    entry("BBBBB", { changed: 2 }),
    entry("CCCCC", { status: null, players: [], changed: null }),
    entry("DDDDD", { status: "suddenDeath", changed: 0 }),
  ];
  status = null;
  localStorage.clear();
  server.mockClear();
  vi.stubGlobal("fetch", server);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the overview", () => {
  it("given no PIN on the phone, when the right one is entered, then the list shows and the PIN is kept", async () => {
    render(<HomeScreen onOpen={vi.fn()} />);
    type("PIN", "blåbær");

    await press("Vis");

    expect(server.mock.calls[0][1].headers).toEqual({
      "x-raci-pin": "bl%C3%A5b%C3%A6r",
    });
    expect(localStorage.getItem("raci:pin")).toBe("blåbær");
    expect(button("Åpne AAAAA")).toBeTruthy();
  });

  it("given tournaments, when shown, then the last changed comes first, each with how far it is", async () => {
    await open();

    const texts = screen.getAllByRole("listitem").map((li) => li.textContent);

    expect(texts[0]).toContain("BBBBB Runde 3 av 6Kari, Ola");
    expect(texts[1]).toContain("AAAAA Ferdig: Ola vant");
    expect(texts[2]).toContain("CCCCC Kan ikke visesIngen spillere");
    expect(texts[3]).toContain("DDDDD Sudden Death");
  });

  it("given a tournament, when pressed, then it opens", async () => {
    const onOpen = vi.fn();
    await open(onOpen);

    await press("Åpne BBBBB");

    expect(onOpen).toHaveBeenCalledWith("BBBBB");
  });

  it("given a PIN that was changed, when the list is asked for, then the phone forgets it and asks again", async () => {
    status = 401;

    await open();

    expect(screen.getByRole("alert").textContent).toBe("Feil PIN.");
    expect(screen.getByLabelText("PIN")).toBeTruthy();
    expect(localStorage.getItem("raci:pin")).toBeNull();
  });

  it.each([
    [429, "For mange"],
    [503, "ikke satt opp"],
    [500, "Fikk ikke kontakt"],
  ])(
    "given the server answers %d, when the list is asked for, then it says why",
    async (answer, text) => {
      status = answer;

      await open();

      expect(screen.getByRole("alert").textContent).toContain(text);
    },
  );

  it("given no network, when the list is refreshed, then it says so and is kept", async () => {
    await open();
    server.mockRejectedValueOnce(new TypeError("offline"));

    await press("Oppdater");

    expect(screen.getByRole("alert").textContent).toContain("Fikk ikke");
    expect(button("Åpne AAAAA")).toBeTruthy();
  });

  it("given no tournaments, when shown, then it says so", async () => {
    entries = [];

    await open();

    expect(screen.getByText("Ingen turneringer.")).toBeTruthy();
  });
});

describe("deleting", () => {
  it("given the dialog, when another code is typed, then nothing can be deleted", async () => {
    await open();
    await press("Slett BBBBB");
    type("Skriv BBBBB for å bekrefte", "AAAAA");

    fireEvent.submit(
      screen.getByLabelText("Skriv BBBBB for å bekrefte").closest("form")!,
    );

    expect(button("Slett for godt").matches(":disabled")).toBe(true);
    expect(deletions()).toEqual([]);
  });

  it("given the dialog, when cancelled, then it closes and nothing is deleted", async () => {
    await open();
    await press("Slett BBBBB");

    await press("Avbryt");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(deletions()).toEqual([]);
  });

  it("given its code is typed, when deleted, then only it goes, and it can't be continued", async () => {
    localStorage.setItem("raci:last-code", "BBBBB");
    await open();
    await press("Slett BBBBB");
    type("Skriv BBBBB for å bekrefte", "bbbbb");

    await press("Slett for godt");

    expect(deletions().map(([url]) => url)).toEqual([
      "/api/raci/tournaments/BBBBB",
    ]);
    expect(screen.queryByText("BBBBB")).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("Fortsett BBBBB")).toBeNull();
  });

  it.each([
    ["refuses", () => void (status = 429), "For mange"],
    [
      "can't be reached",
      () => void server.mockRejectedValueOnce(new TypeError("offline")),
      "Fikk ikke",
    ],
  ])(
    "given the server %s, when deleting, then it says so and the tournament stays",
    async (_, fail, text) => {
      await open();
      await press("Slett BBBBB");
      type("Skriv BBBBB for å bekrefte", "BBBBB");
      fail();

      await press("Slett for godt");

      expect(screen.getByRole("alert").textContent).toContain(text);
      expect(button("Åpne BBBBB")).toBeTruthy();
    },
  );
});
