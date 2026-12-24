import {
  PING,
  PONG,
  parseEvent,
  replay,
  summarise,
  type ServerMessage,
  type TournamentLog,
} from "../shared";

// The parts of the Workers runtime used here, written out so that the unit
// tests, which run in Node, can stand in for them.
export interface Socket {
  send(message: string): void;
  close(code?: number): void;
}
export interface RoomContext {
  storage: {
    get(key: string): Promise<unknown>;
    put(key: string, value: unknown): Promise<void>;
    deleteAll(): Promise<void>;
  };
  acceptWebSocket(socket: Socket): void;
  getWebSockets(): Socket[];
  setWebSocketAutoResponse(pair: unknown): void;
}
declare const WebSocketPair: new () => { 0: Socket; 1: Socket };
declare const WebSocketRequestResponsePair: new (
  request: string,
  response: string,
) => unknown;

const LOG = "log";
const CHANGED = "changed";

function parseJson(message: unknown): Record<string, unknown> | null {
  if (typeof message !== "string") return null;
  try {
    const value: unknown = JSON.parse(message);
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The log after the message, or null when it can't be done: the phone was
 * behind, or the rules don't allow it. */
export function change(
  log: TournamentLog,
  message: unknown,
): TournamentLog | null {
  const parsed = parseJson(message);
  if (parsed?.revision !== log.revision) return null;
  const revision = log.revision + 1;
  if (parsed.type === "undo") {
    return log.events.length
      ? { revision, events: log.events.slice(0, -1) }
      : null;
  }
  const event = parsed.type === "event" ? parseEvent(parsed.event) : null;
  if (!event) return null;
  const events = [...log.events, event];
  return replay(events) ? { revision, events } : null;
}

/**
 * One tournament: a Durable Object that stores its log and sends it to every
 * phone following along. All changes pass through here one at a time, so
 * every phone shows the same. Sockets hibernate between messages.
 */
export class RaciTournament {
  private readonly ctx: RoomContext;

  constructor(ctx: RoomContext) {
    this.ctx = ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  private async log(): Promise<TournamentLog | undefined> {
    return (await this.ctx.storage.get(LOG)) as TournamentLog | undefined;
  }

  private async save(log: TournamentLog): Promise<void> {
    await Promise.all([
      this.ctx.storage.put(LOG, log),
      this.ctx.storage.put(CHANGED, Date.now()),
    ]);
  }

  async fetch(request: Request): Promise<Response> {
    const log = await this.log();
    if (request.method === "POST") {
      if (log) return Response.json({ error: "Taken" }, { status: 409 });
      await this.save({ revision: 0, events: [] });
      return Response.json({ status: "ok" }, { status: 201 });
    }
    if (!log) return Response.json({ error: "Not found" }, { status: 404 });
    if (request.method === "DELETE") {
      await this.ctx.storage.deleteAll();
      for (const each of this.ctx.getWebSockets()) {
        send(each, { type: "deleted" });
        each.close(1000);
      }
      return new Response(null, { status: 204 });
    }
    if (request.headers.get("upgrade") !== "websocket") {
      const changed = await this.ctx.storage.get(CHANGED);
      return Response.json(summarise(log, (changed as number) ?? null));
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    send(server, { type: "log", ...log });
    return new Response(null, {
      status: 101,
      webSocket: client,
    } as ResponseInit);
  }

  async webSocketMessage(socket: Socket, message: unknown): Promise<void> {
    const log = await this.log();
    if (!log) return;
    const next = change(log, message);
    if (!next) return send(socket, { type: "rejected", ...log });
    await this.save(next);
    for (const each of this.ctx.getWebSockets()) {
      send(each, { type: "log", ...next });
    }
  }

  webSocketClose(socket: Socket): void {
    socket.close();
  }
}

function send(socket: Socket, message: ServerMessage): void {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // A phone that is just leaving; it gets the log when it comes back.
  }
}
