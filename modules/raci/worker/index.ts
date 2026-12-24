import { Hono } from "hono";
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  PIN_HEADER,
  parseCode,
  type OverviewEntry,
  type Summary,
} from "../shared";

export { RaciRegistry } from "./registry";
export { RaciTournament } from "./tournament";

/** What the API uses of a Durable Object namespace. */
interface Namespace {
  idFromName(name: string): unknown;
  // `never` lets the runtime's own, stricter namespace type fit.
  get(id: never): { fetch(request: Request): Promise<Response> };
}

export interface RaciEnv {
  RACI_TOURNAMENT: Namespace;
  RACI_REGISTRY: Namespace;
}

const named = (namespace: Namespace, name: string) =>
  namespace.get(namespace.idFromName(name) as never);
const room = (env: RaciEnv, code: string) => named(env.RACI_TOURNAMENT, code);
/** Asks the one registry; the host is never looked up. */
const registry = (env: RaciEnv, path: string, init?: RequestInit) =>
  named(env.RACI_REGISTRY, "registry").fetch(
    new Request(`https://registry${path}`, init),
  );

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  return Array.from(bytes, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join(
    "",
  );
}

const pinHeader = (request: Request) => ({
  [PIN_HEADER]: request.headers.get(PIN_HEADER) ?? "",
});

/** The status to refuse with, or null when the PIN is right. */
async function refusal(env: RaciEnv, request: Request): Promise<number | null> {
  const { status, ok } = await registry(env, "/pin", {
    headers: pinHeader(request),
  });
  return ok ? null : status;
}

const refused = (status: number) =>
  Response.json({ error: "No access" }, { status });

// RACI's API, mounted by the shared Worker at /api/raci. Each tournament is
// a Durable Object named by its code (tournament.ts), and one more lists
// them (registry.ts).
export const raciApi = new Hono<{ Bindings: RaciEnv }>();

raciApi.get("/health", (c) => c.json({ module: "raci", status: "ok" }));

raciApi.post("/tournaments", async (c) => {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const created = await room(c.env, code).fetch(
      new Request(c.req.url, { method: "POST" }),
    );
    if (created.ok) return c.json({ code }, 201);
  }
  return c.json({ error: "No free code" }, 503);
});

// Chooses the overview's PIN, or changes it for those who have it.
raciApi.put("/pin", async (c) => {
  const { status, ok } = await registry(c.env, "/pin", {
    method: "PUT",
    headers: pinHeader(c.req.raw),
    body: await c.req.text(),
  });
  return ok ? c.body(null, 204) : refused(status);
});

// The overview, for those with the PIN.
raciApi.get("/tournaments", async (c) => {
  const status = await refusal(c.env, c.req.raw);
  if (status) return refused(status);
  const codes = (await (await registry(c.env, "/codes")).json()) as string[];
  const entries = await Promise.all(
    codes.map(async (code): Promise<OverviewEntry | null> => {
      const response = await room(c.env, code).fetch(new Request(c.req.url));
      if (!response.ok) return null;
      return { code, ...((await response.json()) as Summary) };
    }),
  );
  return c.json(entries.filter((entry) => entry !== null));
});

// Whether the tournament exists, or with an upgrade a socket to follow and
// change it.
raciApi.get("/tournaments/:code", async (c) => {
  const code = parseCode(c.req.param("code"));
  if (!code) return c.json({ error: "Not found" }, 404);
  const response = await room(c.env, code).fetch(c.req.raw);
  if (response.status !== 404) {
    // Listed whenever it is opened, so those from before there was a list
    // get on it too. The score matters more than the list: go on without.
    await registry(c.env, `/codes/${code}`, { method: "PUT" }).catch(() => {});
  }
  return response;
});

raciApi.delete("/tournaments/:code", async (c) => {
  const status = await refusal(c.env, c.req.raw);
  if (status) return refused(status);
  const code = parseCode(c.req.param("code"));
  if (!code) return c.json({ error: "Not found" }, 404);
  await room(c.env, code).fetch(new Request(c.req.url, { method: "DELETE" }));
  await registry(c.env, `/codes/${code}`, { method: "DELETE" });
  return c.body(null, 204);
});
