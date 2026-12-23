import { Hono } from "hono";
import { CODE_ALPHABET, CODE_LENGTH, parseCode } from "../shared";

export { RaciTournament } from "./tournament";

/** What the API uses of the Durable Object namespace. */
export interface RaciEnv {
  RACI_TOURNAMENT: {
    idFromName(name: string): unknown;
    // `never` lets the runtime's own, stricter namespace type fit.
    get(id: never): { fetch(request: Request): Promise<Response> };
  };
}

const room = (env: RaciEnv, code: string) =>
  env.RACI_TOURNAMENT.get(env.RACI_TOURNAMENT.idFromName(code) as never);

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  return Array.from(bytes, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join(
    "",
  );
}

// RACI's API, mounted by the shared Worker at /api/raci. Each tournament is
// a Durable Object named by its code (tournament.ts).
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

// Whether the tournament exists, or with an upgrade a socket to follow and
// change it.
raciApi.get("/tournaments/:code", (c) => {
  const code = parseCode(c.req.param("code"));
  if (!code) return c.json({ error: "Not found" }, 404);
  return room(c.env, code).fetch(c.req.raw);
});
