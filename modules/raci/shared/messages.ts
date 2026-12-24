import type { TournamentEvent } from "./events";

/** A tournament as it is stored and sent. The revision goes up with every
 * change, an undo included, so a phone that missed one is told apart. */
export interface TournamentLog {
  revision: number;
  events: TournamentEvent[];
}

/** From a phone. The revision is the one it was looking at. */
export type ClientMessage =
  | { type: "event"; revision: number; event: TournamentEvent }
  | { type: "undo"; revision: number };

/** To the phones: the whole log every time, until the tournament is deleted.
 * "rejected" goes only to the phone whose message was refused, with the log
 * as it is. */
export type ServerMessage =
  ({ type: "log" | "rejected" } & TournamentLog) | { type: "deleted" };

// Without the letters and digits that are easily mixed up (0/O, 1/I/L).
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 5;

/** The code as typed or taken from a link, tidied, or null if it isn't one. */
export function parseCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return code.length === CODE_LENGTH &&
    [...code].every((c) => CODE_ALPHABET.includes(c))
    ? code
    : null;
}

export const PING = "ping";
export const PONG = "pong";
