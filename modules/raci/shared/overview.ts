import type { TournamentLog } from "./messages";
import { playerById, replay } from "./tournament";

export type Status = "registration" | "playing" | "suddenDeath" | "finished";

/** What the overview tells about a tournament. */
export interface Summary {
  /** null when its events are no longer allowed by the rules. */
  status: Status | null;
  round: number;
  players: string[];
  winner: string | null;
  /** When something was last registered, in ms, or null if unknown. */
  changed: number | null;
}

export interface OverviewEntry extends Summary {
  code: string;
}

/** The header the overview's PIN is sent in, URI-encoded. */
export const PIN_HEADER = "x-raci-pin";
export const MIN_PIN_LENGTH = 4;
export const MAX_PIN_LENGTH = 64;

/** The PIN as typed, tidied, or null if it can't be one. */
export function parsePin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const pin = value.trim();
  return pin.length >= MIN_PIN_LENGTH && pin.length <= MAX_PIN_LENGTH
    ? pin
    : null;
}

export function summarise(log: TournamentLog, changed: number | null): Summary {
  const t = replay(log.events);
  if (!t) {
    return { status: null, round: 0, players: [], winner: null, changed };
  }
  const { phase } = t;
  const between =
    phase.name === "registration" ||
    phase.name === "suddenDeath" ||
    phase.name === "finished";
  return {
    status: between ? phase.name : "playing",
    round: t.round,
    players: t.players.map((p) => p.name),
    winner:
      phase.name === "finished" ? playerById(t, phase.winnerId)!.name : null,
    changed,
  };
}
