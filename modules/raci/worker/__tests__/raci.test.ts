import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TournamentLog } from "../../shared";
import { RaciTournament, raciApi } from "../index";
import { change, type RoomContext, type Socket } from "../tournament";

const register = (name: string, revision = 0) =>
  JSON.stringify({
    type: "event",
    revision,
    event: { type: "register", name },
  });

const socket = () => ({ send: vi.fn(), close: vi.fn() });
type FakeSocket = ReturnType<typeof socket>;
const received = (s: FakeSocket) =>
  s.send.mock.calls.map(([m]) => JSON.parse(m as string) as unknown);

function room() {
  const stored = new Map<string, unknown>();
  const sockets: Socket[] = [];
  const ctx: RoomContext = {
    storage: {
      get: async (key) => stored.get(key),
      put: async (key, value) => void stored.set(key, value),
      deleteAll: async () => stored.clear(),
    },
    acceptWebSocket: (s) => void sockets.push(s),
    getWebSockets: () => sockets,
    setWebSocketAutoResponse: vi.fn(),
  };
  return { object: new RaciTournament(ctx), sockets, stored };
}

const post = () => new Request("http://x/", { method: "POST" });

beforeEach(() => {
  vi.stubGlobal("WebSocketRequestResponsePair", class {});
});
afterEach(() => vi.unstubAllGlobals());

describe("change", () => {
  const log: TournamentLog = {
    revision: 3,
    events: [{ type: "register", name: "Kari" }],
  };

  it("given the latest revision, when an allowed event comes, then it is added", () => {
    const next = change(log, register("Ola", 3));

    expect(next).toEqual({
      revision: 4,
      events: [...log.events, { type: "register", name: "Ola" }],
    });
  });

  it("given events, when undone, then the last goes and the revision still rises", () => {
    const next = change(log, JSON.stringify({ type: "undo", revision: 3 }));

    expect(next).toEqual({ revision: 4, events: [] });
  });

  it.each([
    ["an old revision", register("Ola", 2)],
    ["an event the rules refuse", register("Kari", 3)],
    ["no event", JSON.stringify({ type: "event", revision: 3 })],
    ["another type", JSON.stringify({ type: "reset", revision: 3 })],
    ["bad JSON", "{"],
    ["JSON that is no object", "null"],
    ["binary", new ArrayBuffer(2)],
  ])("given %s, when it comes, then nothing changes", (_, message) => {
    const next = change(log, message);

    expect(next).toBeNull();
  });

  it("given no events, when undone, then nothing changes", () => {
    const next = change(
      { revision: 0, events: [] },
      JSON.stringify({ type: "undo", revision: 0 }),
    );

    expect(next).toBeNull();
  });
});

describe("RaciTournament", () => {
  it("given a tournament, when created again under its code, then it is refused", async () => {
    const { object } = room();

    const statuses = [
      (await object.fetch(post())).status,
      (await object.fetch(post())).status,
    ];

    expect(statuses).toEqual([201, 409]);
  });

  it("given a code, when looked up, then it is found only once created", async () => {
    const { object } = room();

    const before = await object.fetch(new Request("http://x/"));
    await object.fetch(post());
    const after = await object.fetch(new Request("http://x/"));

    expect([before.status, after.status]).toEqual([404, 200]);
  });

  it("given two phones, when one registers a player, then both get the new log", async () => {
    const { object, sockets } = room();
    const [a, b] = [socket(), socket()];
    sockets.push(a, b);
    await object.fetch(post());

    await object.webSocketMessage(a, register("Kari"));

    const log = {
      type: "log",
      revision: 1,
      events: [{ type: "register", name: "Kari" }],
    };
    expect(received(a)).toEqual([log]);
    expect(received(b)).toEqual([log]);
  });

  it("given two phones registering at once, when the second is behind, then only it is told, with the log as it is", async () => {
    const { object, sockets } = room();
    const [a, b] = [socket(), socket()];
    sockets.push(a, b);
    await object.fetch(post());
    await object.webSocketMessage(a, register("Kari"));

    await object.webSocketMessage(b, register("Ola"));

    expect(received(a)).toHaveLength(1);
    expect(received(b)[1]).toMatchObject({ type: "rejected", revision: 1 });
  });

  it("given a phone that is gone, when a change is sent, then the others still get it", async () => {
    const { object, sockets } = room();
    const [gone, here] = [socket(), socket()];
    gone.send.mockImplementation(() => {
      throw new Error("closed");
    });
    sockets.push(gone, here);
    await object.fetch(post());

    await object.webSocketMessage(here, register("Kari"));

    expect(received(here)).toHaveLength(1);
  });

  it("given no tournament, when a message comes, then nothing is stored", async () => {
    const { object, stored } = room();

    await object.webSocketMessage(socket(), register("Kari"));

    expect(stored.size).toBe(0);
  });

  it("given a phone connects, when its socket opens, then it gets the log", async () => {
    const { object, sockets } = room();
    await object.fetch(post());
    const server = socket();
    vi.stubGlobal(
      "WebSocketPair",
      class {
        0 = socket();
        1 = server;
      },
    );
    // Node refuses status 101, which only the Workers runtime can answer.
    vi.stubGlobal(
      "Response",
      class {
        status: number;
        constructor(_: null, init: ResponseInit) {
          this.status = init.status!;
        }
      },
    );

    const response = await object.fetch(
      new Request("http://x/", { headers: { upgrade: "websocket" } }),
    );

    expect(response.status).toBe(101);
    expect(sockets).toEqual([server]);
    expect(received(server)).toEqual([
      { type: "log", revision: 0, events: [] },
    ]);
  });

  it("given a tournament, when looked up, then it is summed up", async () => {
    const { object } = room();
    await object.fetch(post());
    await object.webSocketMessage(socket(), register("Kari"));

    const res = await object.fetch(new Request("http://x/"));

    expect(await res.json()).toEqual({
      status: "registration",
      round: 1,
      players: ["Kari"],
      winner: null,
      changed: expect.any(Number) as number,
    });
  });

  it("given a tournament from before changes were timed, when looked up, then the time is unknown", async () => {
    const { object, stored } = room();
    stored.set("log", { revision: 0, events: [] });

    const res = await object.fetch(new Request("http://x/"));

    expect(await res.json()).toMatchObject({ changed: null });
  });

  it("given phones following, when the tournament is deleted, then nothing is left and they are told", async () => {
    const { object, sockets, stored } = room();
    const phone = socket();
    sockets.push(phone);
    await object.fetch(post());

    const res = await object.fetch(
      new Request("http://x/", { method: "DELETE" }),
    );

    expect(res.status).toBe(204);
    expect(stored.size).toBe(0);
    expect(received(phone)).toEqual([{ type: "deleted" }]);
    expect(phone.close).toHaveBeenCalled();
  });

  it("given a phone hangs up, when it closes, then the server closes too", () => {
    const { object } = room();
    const s = socket();

    object.webSocketClose(s);

    expect(s.close).toHaveBeenCalled();
  });
});

describe("the API", () => {
  /** Tournaments by code; the first few codes tried can be taken. */
  function env(taken = 0) {
    const asked: string[] = [];
    return {
      asked,
      RACI_REGISTRY: {
        idFromName: (name: string) => name,
        get: () => ({
          fetch: async (): Promise<Response> => {
            throw new Error("down");
          },
        }),
      },
      RACI_TOURNAMENT: {
        idFromName: (name: string) => name,
        get: (id: string) => ({
          fetch: async () => {
            asked.push(id);
            return new Response(null, {
              status: asked.length <= taken ? 409 : 201,
            });
          },
        }),
      },
    };
  }

  it("given a code that is taken, when a tournament is created, then another code is used", async () => {
    const bindings = env(1);

    const res = await raciApi.request(
      "/tournaments",
      { method: "POST" },
      bindings,
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ code: bindings.asked[1] });
  });

  it("given no free code, when a tournament is created, then it gives up", async () => {
    const res = await raciApi.request(
      "/tournaments",
      { method: "POST" },
      env(9),
    );

    expect(res.status).toBe(503);
  });

  it("given a code in small letters, when looked up, then its tournament is asked, even with the list down", async () => {
    const bindings = env();

    await raciApi.request("/tournaments/abc23", {}, bindings);

    expect(bindings.asked).toEqual(["ABC23"]);
  });

  it("given something that is no code, when looked up, then it is a 404 without asking", async () => {
    const bindings = env();

    const res = await raciApi.request("/tournaments/nope", {}, bindings);

    expect(res.status).toBe(404);
    expect(bindings.asked).toEqual([]);
  });
});
