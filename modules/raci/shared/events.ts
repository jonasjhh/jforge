import type { Putt } from "./rules";

export type GambleChoice = "bank" | "gamble" | "jackpot";

/** Everything a scorekeeper can register. A tournament is the list of its
 * events; every score follows from replaying them (tournament.ts). */
export type TournamentEvent =
  | { type: "register"; name: string }
  | { type: "withdraw"; playerId: string }
  | { type: "start" }
  | { type: "challenger"; playerId: string }
  | { type: "opponent"; playerId: string }
  | { type: "duel"; challenger: Putt; opponent: Putt }
  | { type: "gamble"; choice: GambleChoice; hit: boolean }
  | { type: "suddenDeath"; hits: string[] };

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null;

function parsePutt(value: unknown): Putt | null {
  if (!isObject(value)) return null;
  const { distance, hit } = value;
  if (typeof distance !== "number" || typeof hit !== "boolean") return null;
  return { distance, hit };
}

/** An event from outside, with only the fields it should have, or null when
 * it has not the shape of one. Whether it is allowed is tournament.ts's. */
export function parseEvent(value: unknown): TournamentEvent | null {
  if (!isObject(value)) return null;
  switch (value.type) {
    case "register":
      return typeof value.name === "string"
        ? { type: "register", name: value.name }
        : null;
    case "withdraw":
    case "challenger":
    case "opponent":
      return typeof value.playerId === "string"
        ? { type: value.type, playerId: value.playerId }
        : null;
    case "start":
      return { type: "start" };
    case "duel": {
      const challenger = parsePutt(value.challenger);
      const opponent = parsePutt(value.opponent);
      return challenger && opponent
        ? { type: "duel", challenger, opponent }
        : null;
    }
    case "gamble": {
      const { choice, hit } = value;
      if (typeof hit !== "boolean") return null;
      return choice === "bank" || choice === "gamble" || choice === "jackpot"
        ? { type: "gamble", choice, hit }
        : null;
    }
    case "suddenDeath": {
      const { hits } = value;
      return Array.isArray(hits) && hits.every((id) => typeof id === "string")
        ? { type: "suddenDeath", hits }
        : null;
    }
    default:
      return null;
  }
}
