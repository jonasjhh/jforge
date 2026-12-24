import { PIN_HEADER } from "../shared";

export interface RegistryContext {
  storage: {
    get(key: string): Promise<unknown>;
    put(key: string, value: unknown): Promise<void>;
    delete(key: string): Promise<boolean>;
    list(options: { prefix: string }): Promise<Map<string, unknown>>;
  };
}

/** Wrong PINs allowed per window, from everyone together, before the
 * overview shuts for the rest of it. */
export const MAX_FAILURES = 10;
export const WINDOW_MS = 15 * 60_000;

/** The overview asks each tournament for its summary, so it has an end. */
export const MAX_LISTED = 200;

const FAILURES = "failures";
const CODE = "code:";

interface Failures {
  count: number;
  since: number;
}

const answer = (status: number) => new Response(null, { status });

function pinIn(request: Request): string | null {
  try {
    return decodeURIComponent(request.headers.get(PIN_HEADER) ?? "") || null;
  } catch {
    return null;
  }
}

/**
 * The one list of tournaments, since a Durable Object can't be found without
 * its name, and the guard of the overview's PIN. It holds only codes: what
 * is told about a tournament comes from the tournament itself.
 */
export class RaciRegistry {
  private readonly storage: RegistryContext["storage"];
  private readonly pin: string | undefined;

  constructor(ctx: RegistryContext, env: { RACI_PIN?: string }) {
    this.storage = ctx.storage;
    this.pin = env.RACI_PIN;
  }

  /** GET /pin checks the PIN; GET /codes lists; PUT and DELETE /codes/:code. */
  async fetch(request: Request): Promise<Response> {
    const [, collection, code] = new URL(request.url).pathname.split("/");
    if (collection === "pin") return answer(await this.check(pinIn(request)));
    if (request.method === "PUT") {
      const known = await this.storage.get(CODE + code);
      if (!known) await this.storage.put(CODE + code, Date.now());
      return answer(204);
    }
    if (request.method === "DELETE") {
      await this.storage.delete(CODE + code);
      return answer(204);
    }
    const added = await this.storage.list({ prefix: CODE });
    return Response.json(
      [...added]
        .sort(([, a], [, b]) => Number(b) - Number(a))
        .slice(0, MAX_LISTED)
        .map(([key]) => key.slice(CODE.length)),
    );
  }

  /** 204 for the right PIN, 401 for a wrong one, 429 after too many wrong
   * ones, and 503 when none is set up: then nobody gets in. */
  private async check(pin: string | null): Promise<number> {
    if (!this.pin) return 503;
    if (!pin) return 401;
    const now = Date.now();
    const stored = (await this.storage.get(FAILURES)) as Failures | undefined;
    const failures =
      stored && now - stored.since < WINDOW_MS
        ? stored
        : { count: 0, since: now };
    if (failures.count >= MAX_FAILURES) return 429;
    if (pin === this.pin) return 204;
    await this.storage.put(FAILURES, {
      ...failures,
      count: failures.count + 1,
    });
    return 401;
  }
}
