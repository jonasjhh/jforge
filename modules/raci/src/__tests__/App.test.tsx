// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { TournamentEvent, TournamentLog } from "../../shared";
import { change } from "../../worker/tournament";
import { App } from "../App";

const CODE = "ABC23";

/** Stands in for the server: one tournament, run by the Worker's own rules. */
let log: TournamentLog;
let sockets: FakeSocket[];
/** When set, the server takes messages and never answers. */
let silent: boolean;

class FakeSocket {
  static OPEN = 1;
  readyState = 1;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  sent: string[] = [];
  url: string;
  constructor(url: string) {
    this.url = url;
    sockets.push(this);
  }
  receive(type: "log" | "rejected") {
    this.onmessage?.({ data: JSON.stringify({ type, ...log }) });
  }
  send(message: string) {
    this.sent.push(message);
    if (silent) return;
    if (message === "ping") return this.onmessage?.({ data: "pong" });
    const next = change(log, message);
    if (next) log = next;
    this.receive(next ? "log" : "rejected");
  }
  close() {
    this.readyState = 3;
  }
}

const line = () => sockets.at(-1)!;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const putt = (player: string, result: "Treff" | "Bom") =>
  fireEvent.click(
    within(
      screen.getByRole("radiogroup", { name: `Putten til ${player}` }),
    ).getByRole("radio", { name: result }),
  );

/** Opens the tournament after these events. */
function open(...events: TournamentEvent[]) {
  log = { revision: events.length, events };
  history.replaceState(null, "", `/raci/${CODE}`);
  render(<App />);
  act(() => line().receive("log"));
}

const registered: TournamentEvent[] = [
  { type: "register", name: "Kari" },
  { type: "register", name: "Ola" },
];
const inDuel: TournamentEvent[] = [
  ...registered,
  { type: "start" },
  { type: "challenger", playerId: "p1" },
  { type: "opponent", playerId: "p2" },
];
const kariWins: TournamentEvent = {
  type: "duel",
  challenger: { distance: 5, hit: true },
  opponent: { distance: 5, hit: false },
};
const olaWins: TournamentEvent = {
  type: "duel",
  challenger: { distance: 5, hit: false },
  opponent: { distance: 5, hit: true },
};
const bank: TournamentEvent = { type: "gamble", choice: "bank", hit: false };
const nextDuel: TournamentEvent[] = [
  { type: "challenger", playerId: "p1" },
  { type: "opponent", playerId: "p2" },
];

beforeEach(() => {
  log = { revision: 0, events: [] };
  sockets = [];
  silent = false;
  localStorage.clear();
  history.replaceState(null, "", "/raci/");
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
  });
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ code: CODE }, { status: 201 })),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the home screen", () => {
  it("given no tournament, when a new one is made, then it opens under its code", async () => {
    render(<App />);

    await act(async () => press("Ny turnering"));

    expect(location.pathname).toBe(`/raci/${CODE}`);
    expect(line().url).toMatch(/^ws:.*\/api\/raci\/tournaments\/ABC23$/);
  });

  it("given no network, when a new tournament is made, then it says so and can be tried again", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 503 }));
    render(<App />);

    await act(async () => press("Ny turnering"));

    expect(screen.getByRole("alert").textContent).toContain("Fikk ikke");
    expect(button("Ny turnering")).toHaveProperty("disabled", false);
  });

  it("given a code in small letters, when joining, then that tournament opens", () => {
    render(<App />);
    type("Turneringskode", "abc23");

    press("Bli med");

    expect(screen.getByText(CODE)).toBeTruthy();
  });

  it("given a tournament was open, when back home, then it can be continued", () => {
    open(...registered);

    press("← Forsiden");

    expect(button(`Fortsett ${CODE}`)).toBeTruthy();
  });

  it("given a tournament, when the phone's back button is used, then the home screen shows", () => {
    open(...registered);
    history.replaceState(null, "", "/raci/");

    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));

    expect(button("Ny turnering")).toBeTruthy();
  });

  it("given a last tournament, when it is continued, then it opens", () => {
    localStorage.setItem("raci:last-code", CODE);
    render(<App />);

    press(`Fortsett ${CODE}`);

    expect(location.pathname).toBe(`/raci/${CODE}`);
  });
});

describe("a tournament", () => {
  it("given registration, when names are added and one removed, then only the rest are listed", () => {
    open();

    for (const name of ["Kari", "Ola"]) {
      type("Navn", name);
      press("Legg til");
    }
    press("Fjern Kari");

    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      ["Ola✕"],
    );
    expect(button("Start turneringen")).toHaveProperty("disabled", true);
  });

  it("given a name already registered, when typed again, then it can't be added", () => {
    open(...registered);
    type("Navn", "kari");

    fireEvent.submit(screen.getByLabelText("Navn").closest("form")!);

    expect(button("Legg til")).toHaveProperty("disabled", true);
    expect(log.events).toHaveLength(2);
  });

  it("given registered players, when a first duel is played through, then its result is registered", () => {
    open(...registered);

    press("Start turneringen");
    press(/^Kari/);
    press(/^Ola/);
    type("Distanse for Kari", "7,5");
    fireEvent.click(
      within(screen.getByRole("group", { name: "Ola" })).getByRole("button", {
        name: "8 m",
      }),
    );
    putt("Kari", "Treff");
    putt("Ola", "Treff");
    const verdict = screen.getByText("Ola vinner duellen");
    press("Registrer duellen");

    expect(verdict).toBeTruthy();
    expect(log.events.at(-1)).toEqual({
      type: "duel",
      challenger: { distance: 7.5, hit: true },
      opponent: { distance: 8, hit: true },
    });
    expect(screen.getByText("Ola vant duellen")).toBeTruthy();
  });

  it("given a duel, when a distance is outside 3–10 m, then it can't be registered", () => {
    open(...inDuel);
    type("Distanse for Kari", "11");
    type("Distanse for Ola", "5");
    putt("Kari", "Treff");
    putt("Ola", "Bom");

    expect(button("Registrer duellen")).toHaveProperty("disabled", true);
  });

  it("given a lost duel, when the loser gambles and misses, then the points show in the jackpot", () => {
    open(...inDuel, kariWins);
    fireEvent.click(screen.getByRole("radio", { name: /^Gamble/ }));
    const early = (button("Registrer valget") as HTMLButtonElement).disabled;
    putt("Ola", "Bom");

    press("Registrer valget");

    expect(early).toBe(true);
    expect(screen.getByText("1 poeng")).toBeTruthy();
    expect(screen.getByText("3 på Kari")).toBeTruthy();
    expect(
      screen.getByText("Ola har færrest poeng og bestemmer."),
    ).toBeTruthy();
  });

  it("given a lost duel, when the loser banks, then no putt is asked for", () => {
    open(...inDuel, kariWins);
    fireEvent.click(screen.getByRole("radio", { name: /^Banken/ }));

    press("Registrer valget");

    expect(log.events.at(-1)).toEqual(bank);
  });

  it("given the reigning winner is knocked out, when the duel is over, then the bounty is announced", () => {
    open(...inDuel, kariWins, bank, ...nextDuel, olaWins);

    expect(screen.getByText("Ola får dusøren på 3 poeng.")).toBeTruthy();
    expect(screen.getByText("Ingen")).toBeTruthy();
  });

  it("given six rounds won by one, when it is over, then they are the champion", () => {
    const round = [...nextDuel, kariWins, bank];
    open(...registered, { type: "start" }, ...Array(6).fill(round).flat());

    expect(screen.getByText("Turneringsvinner")).toBeTruthy();
    expect(screen.getByText("42 poeng")).toBeTruthy();
  });

  it("given a registration, when undone and confirmed, then it is taken back", () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    open(...registered);

    press("Angre påmeldingen");

    expect(confirm).toHaveBeenCalledWith("Angre påmeldingen?");
    expect(log.events).toEqual([registered[0]]);
  });
});

describe("staying in step", () => {
  it("given another phone registers a player, when the log comes, then it shows here", () => {
    open(...registered);
    log = {
      revision: 3,
      events: [...registered, { type: "register", name: "Per" }],
    };

    act(() => line().receive("log"));

    expect(screen.getByText("Per")).toBeTruthy();
  });

  it("given another phone came first, when something is registered, then it is refused and the state now is shown", () => {
    open(...registered);
    log = { revision: 3, events: [registered[0]] };

    press("Start turneringen");

    expect(screen.getByRole("alert").textContent).toContain("Ikke registrert");
    expect(screen.queryByText("Ola")).toBeNull();
  });

  it("given the line drops, when it is back, then nothing could be registered in between", async () => {
    open(...registered);

    await act(async () => line().onclose!());
    const offline = screen.getByRole("status").textContent;
    const locked = screen.getByRole("group").matches(":disabled");
    act(() => vi.advanceTimersByTime(1500));
    act(() => line().receive("log"));

    expect(offline).toContain("Mistet forbindelsen");
    expect(locked).toBe(true);
    expect(sockets).toHaveLength(2);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("given a server that stopped answering, when a ping goes unanswered, then it connects again", async () => {
    open(...registered);
    silent = true;

    await act(async () => vi.advanceTimersByTime(15_000 + 5000 + 1500));

    expect(sockets).toHaveLength(2);
  });

  it("given a healthy line, when pings are answered, then it is kept", async () => {
    open(...registered);

    await act(async () => vi.advanceTimersByTime(60_000));

    expect(sockets).toHaveLength(1);
    expect(sockets[0].sent).toContain("ping");
  });

  it("given the phone slept, when it wakes, then it connects anew", () => {
    open(...registered);

    act(() => void document.dispatchEvent(new Event("visibilitychange")));

    expect(sockets).toHaveLength(2);
    expect(sockets[0].readyState).toBe(3);
  });

  it("given a code nobody has, when connecting fails, then it says so and stops trying", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 404 }));
    history.replaceState(null, "", `/raci/${CODE}`);
    render(<App />);

    await act(async () => line().onclose!());
    act(() => vi.advanceTimersByTime(10_000));

    expect(screen.getByRole("alert").textContent).toContain("Fant ingen");
    expect(sockets).toHaveLength(1);
  });

  it("given a tournament open, when it is deleted elsewhere, then it says so, stops trying and isn't offered again", () => {
    open(...registered);

    act(() => line().onmessage!({ data: JSON.stringify({ type: "deleted" }) }));
    act(() => void document.dispatchEvent(new Event("visibilitychange")));

    expect(screen.getByRole("alert").textContent).toContain("er slettet");
    expect(sockets).toHaveLength(1);
    expect(localStorage.getItem("raci:last-code")).toBeNull();
  });

  it("given a log this version can't replay, when it comes, then it asks for a reload", () => {
    open({ type: "start" });

    expect(screen.getByRole("status").textContent).toContain("Last inn");
  });
});

describe("sharing", () => {
  it("given a phone that can share, when sharing, then the link is offered", async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal("navigator", { share });
    open(...registered);

    await act(async () => press("Del"));

    expect(share).toHaveBeenCalledWith({
      title: "RACI",
      url: `${location.origin}/raci/${CODE}`,
    });
  });

  it("given a browser that can't share, when sharing, then the link is copied", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    open(...registered);

    await act(async () => press("Del"));

    expect(writeText).toHaveBeenCalledWith(`${location.origin}/raci/${CODE}`);
    expect(button("Lenke kopiert")).toBeTruthy();
  });
});
