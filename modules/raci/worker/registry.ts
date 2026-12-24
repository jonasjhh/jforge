import { PIN_HEADER, parsePin } from "../shared";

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

/** Where the PIN is kept. If it is forgotten, raise the number and deploy:
 * the next to open the overview then chooses a new one. */
const PIN = "pin:1";
const FAILURES = "failures";
const CODE = "code:";

interface Failures {
  count: number;
  since: number;
}

/** The PIN as stored: never itself, only its hash. */
interface SealedPin {
  salt: string;
  hash: string;
}

async function seal(
  pin: string,
  salt: string = crypto.randomUUID(),
): Promise<SealedPin> {
  const bytes = new TextEncoder().encode(salt + pin);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hash = Array.from(digest, (b) => b.toString(16).padStart(2, "0"));
  return { salt, hash: hash.join("") };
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

  constructor(ctx: RegistryContext) {
    this.storage = ctx.storage;
  }

  /** GET /pin checks the PIN and PUT /pin chooses one; GET /codes lists;
   * PUT and DELETE /codes/:code. */
  async fetch(request: Request): Promise<Response> {
    const [, collection, code] = new URL(request.url).pathname.split("/");
    if (collection === "pin") {
      return answer(
        request.method === "PUT"
          ? await this.choose(await request.text(), pinIn(request))
          : await this.check(pinIn(request)),
      );
    }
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
   * ones, and 428 when none is chosen yet: then nobody gets in. */
  private async check(pin: string | null): Promise<number> {
    const sealed = (await this.storage.get(PIN)) as SealedPin | undefined;
    if (!sealed) return 428;
    if (!pin) return 401;
    // Hashed before the failures are read: nothing may come between reading
    // and counting, or many guesses at once would count as one.
    const right = (await seal(pin, sealed.salt)).hash === sealed.hash;
    const now = Date.now();
    const stored = (await this.storage.get(FAILURES)) as Failures | undefined;
    const failures =
      stored && now - stored.since < WINDOW_MS
        ? stored
        : { count: 0, since: now };
    if (failures.count >= MAX_FAILURES) return 429;
    if (right) return 204;
    await this.storage.put(FAILURES, {
      ...failures,
      count: failures.count + 1,
    });
    return 401;
  }

  /** The first PIN is anyone's to choose; after that it takes the current
   * one. 400 when the new one can't be a PIN. */
  private async choose(text: string, current: string | null): Promise<number> {
    const pin = parsePin(text);
    if (!pin) return 400;
    const sealed = await seal(pin);
    if (await this.storage.get(PIN)) {
      const status = await this.check(current);
      if (status !== 204) return status;
    }
    await this.storage.put(PIN, sealed);
    return 204;
  }
}
