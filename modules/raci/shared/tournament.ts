import type { TournamentEvent } from "./events";
import {
  BOUNTY_STEP,
  MAX_DISTANCE,
  MIN_DISTANCE,
  MIN_PLAYERS,
  ROUNDS,
  SUDDEN_DEATH_START,
  challengerWins,
  handicaps,
  loserPoints,
  winnerPoints,
  type Putt,
} from "./rules";

export const MAX_NAME_LENGTH = 30;

export interface Player {
  id: string;
  name: string;
  total: number;
  /** In metres, fixed for the whole round. */
  handicap: number;
  /** What each round gave, bounties and jackpots included. */
  rounds: number[];
  /** Out of the round under way. */
  out: boolean;
}

export type Phase =
  /** Players sign up. */
  | { name: "registration" }
  /** The round's first challenger is to be named. */
  | { name: "challenger" }
  /** The challenger picks an opponent. */
  | { name: "opponent"; challengerId: string }
  | { name: "duel"; challengerId: string; opponentId: string }
  /** The loser banks or gambles the round points. */
  | {
      name: "gamble";
      winnerId: string;
      loserId: string;
      points: number;
      bounty: number;
    }
  | { name: "suddenDeath"; playerIds: string[]; distance: number }
  | { name: "finished"; winnerId: string };

export interface Tournament {
  players: Player[];
  phase: Phase;
  /** The round under way, from 1. */
  round: number;
  /** The duel under way in the round, from 1. */
  duel: number;
  jackpot: number;
  /** On the winner of the last round, until someone knocks them out. */
  bounty: { playerId: string; points: number } | null;
  /** Numbers the next player, so an id is never used twice. */
  nextId: number;
}

export const newTournament: Tournament = {
  players: [],
  phase: { name: "registration" },
  round: 1,
  duel: 1,
  jackpot: 0,
  bounty: null,
  nextId: 1,
};

export const playerById = (t: Tournament, id: string) =>
  t.players.find((p) => p.id === id);

/** The players with the most points, best first. */
export const standings = (t: Tournament) =>
  [...t.players].sort((a, b) => b.total - a.total);

/** Those with the fewest points: they decide who challenges first. */
export function lastPlaced(t: Tournament): Player[] {
  const fewest = Math.min(...t.players.map((p) => p.total));
  return t.players.filter((p) => p.total === fewest);
}

/** Whom the challenger can pick: those yet to play in the round. */
export const opponentsFor = (t: Tournament, challengerId: string) =>
  t.players.filter((p) => !p.out && p.id !== challengerId);

const award = (t: Tournament, id: string, points: number): Tournament => ({
  ...t,
  players: t.players.map((p) =>
    p.id === id
      ? {
          ...p,
          total: p.total + points,
          rounds: p.rounds.map((r, i) => (i === t.round - 1 ? r + points : r)),
        }
      : p,
  ),
});

function startRound(t: Tournament, round: number): Tournament {
  const metres = handicaps(t.players.map((p) => p.total));
  return {
    ...t,
    round,
    duel: 1,
    phase: { name: "challenger" },
    players: t.players.map((p, i) => ({
      ...p,
      // Everyone starts the first round without one.
      handicap: round === 1 ? 0 : metres[i],
      rounds: [...p.rounds, 0],
      out: false,
    })),
  };
}

function endRound(t: Tournament, winnerId: string): Tournament {
  // A bounty still there is the winner's own: anyone else would have had to
  // knock its holder out.
  const next: Tournament = {
    ...award(t, winnerId, winnerPoints(t.players.length)),
    bounty: {
      playerId: winnerId,
      points: (t.bounty?.points ?? 0) + BOUNTY_STEP,
    },
  };
  if (t.round < ROUNDS) return startRound(next, t.round + 1);

  const most = Math.max(...next.players.map((p) => p.total));
  const leaders = next.players.filter((p) => p.total === most);
  return {
    ...next,
    phase:
      leaders.length === 1
        ? { name: "finished", winnerId: leaders[0].id }
        : {
            name: "suddenDeath",
            playerIds: leaders.map((p) => p.id),
            distance: SUDDEN_DEATH_START,
          },
  };
}

function register(t: Tournament, raw: string): Tournament | null {
  const name = raw.trim();
  const taken = t.players.some(
    (p) => p.name.toLowerCase() === name.toLowerCase(),
  );
  if (!name || name.length > MAX_NAME_LENGTH || taken) return null;
  return {
    ...t,
    nextId: t.nextId + 1,
    players: [
      ...t.players,
      {
        id: `p${t.nextId}`,
        name,
        total: 0,
        handicap: 0,
        rounds: [],
        out: false,
      },
    ],
  };
}

const allowed = ({ distance }: Putt) =>
  distance >= MIN_DISTANCE && distance <= MAX_DISTANCE;

function duel(
  t: Tournament,
  challengerId: string,
  opponentId: string,
  challengerPutt: Putt,
  opponentPutt: Putt,
): Tournament | null {
  if (!allowed(challengerPutt) || !allowed(opponentPutt)) return null;
  const won = challengerWins(
    challengerPutt,
    playerById(t, challengerId)!.handicap,
    opponentPutt,
    playerById(t, opponentId)!.handicap,
  );
  const [winnerId, loserId] = won
    ? [challengerId, opponentId]
    : [opponentId, challengerId];
  const bounty = t.bounty?.playerId === loserId ? t.bounty.points : 0;
  const paid = award(t, winnerId, bounty);
  return {
    ...paid,
    bounty: bounty ? null : t.bounty,
    players: paid.players.map((p) =>
      p.id === loserId ? { ...p, out: true } : p,
    ),
    phase: {
      name: "gamble",
      winnerId,
      loserId,
      points: loserPoints(t.duel),
      bounty,
    },
  };
}

function gamble(
  t: Tournament,
  { winnerId, loserId, points }: Extract<Phase, { name: "gamble" }>,
  { choice, hit }: Extract<TournamentEvent, { type: "gamble" }>,
): Tournament {
  let settled: Tournament;
  if (choice === "bank") {
    settled = award(t, loserId, points);
  } else if (!hit) {
    settled = { ...t, jackpot: t.jackpot + points };
  } else if (choice === "gamble") {
    settled = award(t, loserId, points * 2);
  } else {
    settled = { ...award(t, loserId, points + t.jackpot), jackpot: 0 };
  }
  return opponentsFor(settled, winnerId).length === 0
    ? endRound(settled, winnerId)
    : {
        ...settled,
        duel: t.duel + 1,
        phase: { name: "opponent", challengerId: winnerId },
      };
}

function suddenDeath(
  t: Tournament,
  { playerIds, distance }: Extract<Phase, { name: "suddenDeath" }>,
  hits: string[],
): Tournament | null {
  if (hits.some((id) => !playerIds.includes(id))) return null;
  const hitters = playerIds.filter((id) => hits.includes(id));
  // When everyone misses, everyone goes on.
  const left = hitters.length ? hitters : playerIds;
  return {
    ...t,
    phase:
      left.length === 1
        ? { name: "finished", winnerId: left[0] }
        : {
            name: "suddenDeath",
            playerIds: left,
            distance: Math.min(MAX_DISTANCE, distance + 1),
          },
  };
}

/** The tournament after the event, or null when the rules don't allow the
 * event now. */
export function apply(
  t: Tournament,
  event: TournamentEvent,
): Tournament | null {
  const { phase } = t;
  switch (event.type) {
    case "register":
      return phase.name === "registration" ? register(t, event.name) : null;
    case "withdraw":
      return phase.name === "registration" && playerById(t, event.playerId)
        ? { ...t, players: t.players.filter((p) => p.id !== event.playerId) }
        : null;
    case "start":
      return phase.name === "registration" && t.players.length >= MIN_PLAYERS
        ? startRound(t, 1)
        : null;
    case "challenger":
      return phase.name === "challenger" && playerById(t, event.playerId)
        ? { ...t, phase: { name: "opponent", challengerId: event.playerId } }
        : null;
    case "opponent":
      return phase.name === "opponent" &&
        opponentsFor(t, phase.challengerId).some((p) => p.id === event.playerId)
        ? {
            ...t,
            phase: {
              name: "duel",
              challengerId: phase.challengerId,
              opponentId: event.playerId,
            },
          }
        : null;
    case "duel":
      return phase.name === "duel"
        ? duel(
            t,
            phase.challengerId,
            phase.opponentId,
            event.challenger,
            event.opponent,
          )
        : null;
    case "gamble":
      return phase.name === "gamble" ? gamble(t, phase, event) : null;
    case "suddenDeath":
      return phase.name === "suddenDeath"
        ? suddenDeath(t, phase, event.hits)
        : null;
  }
}

/** The tournament its events make, or null when one of them isn't allowed. */
export function replay(events: TournamentEvent[]): Tournament | null {
  let t: Tournament | null = newTournament;
  for (const event of events) {
    t = t && apply(t, event);
  }
  return t;
}
