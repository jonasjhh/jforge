import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PIN_HEADER } from "../../shared";
import { raciApi } from "../index";
import { MAX_FAILURES, RaciRegistry, WINDOW_MS } from "../registry";

const PIN = "blåbær 7";

/** The real registry over a map, and tournaments that are only a summary. */
async function setUp(pin: string | undefined, ...existing: string[]) {
  const stored = new Map<string, unknown>();
  const rooms = new Set(existing);
  const registry = new RaciRegistry({
    storage: {
      get: async (key) => stored.get(key),
      put: async (key, value) => void stored.set(key, value),
      delete: async (key) => stored.delete(key),
      list: async ({ prefix }) =>
        new Map([...stored].filter(([key]) => key.startsWith(prefix))),
    },
  });
  const env = {
    RACI_REGISTRY: { idFromName: (name: string) => name, get: () => registry },
    RACI_TOURNAMENT: {
      idFromName: (name: string) => name,
      get: (code: string) => ({
        fetch: async ({ method }: Request) => {
          if (!rooms.has(code)) return new Response(null, { status: 404 });
          if (method === "DELETE") rooms.delete(code);
          return Response.json({ status: "registration" });
        },
      }),
    },
  };
  const request = (
    path: string,
    method = "GET",
    given?: string,
    body?: string,
  ) =>
    raciApi.request(
      path,
      {
        method,
        body,
        headers: given ? { [PIN_HEADER]: encodeURIComponent(given) } : {},
      },
      env,
    );
  if (pin) await request("/pin", "PUT", undefined, pin);
  return { rooms, request, stored, registry };
}

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

describe("the overview", () => {
  it("given tournaments that were opened, when listed with the PIN, then the newest comes first and one that is gone is left out", async () => {
    const { rooms, request } = await setUp(PIN, "AAAAA", "BBBBB", "CCCCC");
    for (const code of ["AAAAA", "BBBBB", "CCCCC", "AAAAA"]) {
      await request(`/tournaments/${code}`);
      vi.advanceTimersByTime(1000);
    }
    rooms.delete("BBBBB");

    const res = await request("/tournaments", "GET", PIN);

    expect(await res.json()).toEqual([
      { code: "CCCCC", status: "registration" },
      { code: "AAAAA", status: "registration" },
    ]);
  });

  it("given a code nobody has, when looked up, then it isn't listed", async () => {
    const { rooms, request } = await setUp(PIN);
    await request("/tournaments/AAAAA");
    rooms.add("AAAAA");

    const res = await request("/tournaments", "GET", PIN);

    expect(await res.json()).toEqual([]);
  });

  it.each([
    ["no PIN is chosen yet", undefined, PIN, 428],
    ["no PIN is given", PIN, undefined, 401],
    ["a wrong PIN is given", PIN, "1234", 401],
  ])(
    "given %s, when listing or deleting, then it is refused and nothing goes",
    async (_, pin, given, status) => {
      const { rooms, request } = await setUp(pin, "AAAAA");

      const listed = await request("/tournaments", "GET", given);
      const deleted = await request("/tournaments/AAAAA", "DELETE", given);

      expect([listed.status, deleted.status]).toEqual([status, status]);
      expect(rooms.has("AAAAA")).toBe(true);
    },
  );

  it("given too many wrong PINs, when the right one comes, then it is let in only after the window", async () => {
    const { request } = await setUp(PIN);
    for (let i = 0; i < MAX_FAILURES; i++) {
      await request("/tournaments", "GET", `${i}`);
    }

    const shut = await request("/tournaments", "GET", PIN);
    vi.advanceTimersByTime(WINDOW_MS);
    const open = await request("/tournaments", "GET", PIN);

    expect([shut.status, open.status]).toEqual([429, 200]);
  });
});

describe("deleting", () => {
  it("given the PIN, when a tournament is deleted, then it is gone from the list too", async () => {
    const { rooms, request } = await setUp(PIN, "AAAAA");
    await request("/tournaments/AAAAA");

    const res = await request("/tournaments/AAAAA", "DELETE", PIN);

    rooms.add("AAAAA");
    const left = await request("/tournaments", "GET", PIN);
    expect(res.status).toBe(204);
    expect(await left.json()).toEqual([]);
  });

  it("given something that is no code, when deleted, then it is a 404", async () => {
    const { request } = await setUp(PIN);

    const res = await request("/tournaments/nope", "DELETE", PIN);

    expect(res.status).toBe(404);
  });

  it("given a PIN header that can't be decoded, when it comes, then it is refused", async () => {
    const { registry } = await setUp(PIN);

    const res = await registry.fetch(
      new Request("https://registry/pin", { headers: { [PIN_HEADER]: "%" } }),
    );

    expect(res.status).toBe(401);
  });
});

describe("choosing the PIN", () => {
  const opens = async (
    request: Awaited<ReturnType<typeof setUp>>["request"],
    pin: string,
  ) => (await request("/tournaments", "GET", pin)).status;

  it("given none yet, when one is chosen, then it opens the overview and is stored only as a hash", async () => {
    const { request, stored } = await setUp(undefined);

    const res = await request("/pin", "PUT", undefined, ` ${PIN} `);

    expect(res.status).toBe(204);
    expect(await opens(request, PIN)).toBe(200);
    expect(JSON.stringify([...stored])).not.toContain(PIN);
  });

  it.each([undefined, "wrong"])(
    "given one is chosen, when another comes with %j as the current, then it is refused",
    async (current) => {
      const { request } = await setUp(PIN);

      const res = await request("/pin", "PUT", current, "4321");

      expect(res.status).toBe(401);
      expect(await opens(request, PIN)).toBe(200);
    },
  );

  it("given the current PIN, when it is changed, then only the new one opens", async () => {
    const { request } = await setUp(PIN);

    const res = await request("/pin", "PUT", PIN, "4321");

    expect(res.status).toBe(204);
    expect(await opens(request, "4321")).toBe(200);
    expect(await opens(request, PIN)).toBe(401);
  });

  it.each(["", "123", "x".repeat(65)])(
    "given none yet, when %j is chosen, then it is refused",
    async (pin) => {
      const { request } = await setUp(undefined);

      const res = await request("/pin", "PUT", undefined, pin);

      expect(res.status).toBe(400);
      expect(await opens(request, pin)).toBe(428);
    },
  );

  it("given two choose at once, when both come, then only one gets in", async () => {
    const { request } = await setUp(undefined);

    const both = await Promise.all(
      ["1111", "2222"].map((pin) => request("/pin", "PUT", undefined, pin)),
    );

    expect(both.map((res) => res.status).sort()).toEqual([204, 401]);
  });

  it("given many wrong PINs at once, when they come, then each is counted", async () => {
    const { request } = await setUp(PIN);

    await Promise.all(
      Array.from({ length: MAX_FAILURES }, (_, i) =>
        request("/tournaments", "GET", `wrong ${i}`),
      ),
    );

    expect(await opens(request, PIN)).toBe(429);
  });
});
