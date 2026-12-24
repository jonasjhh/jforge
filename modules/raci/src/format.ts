import { ROUNDS, type Summary, type TournamentEvent } from "../shared";

const number = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 3 });

/** 8.25 as "8,25 m". */
export const metres = (n: number) => `${number.format(n)} m`;

/** A handicap with its sign: "+1,5 m", "−0,5 m", "0 m". */
export const signedMetres = (n: number) => (n > 0 ? "+" : "") + metres(n);

export const pointsText = (n: number) => `${n} poeng`;

/** "Kari", "Kari og Ola", "Kari, Ola og Per". */
export const names = (players: { name: string }[]) =>
  new Intl.ListFormat("nb-NO").format(players.map((p) => p.name));

/** How far a tournament has come. */
export function statusText({ status, round, winner }: Summary): string {
  switch (status) {
    case "registration":
      return "Påmelding";
    case "playing":
      return `Runde ${round} av ${ROUNDS}`;
    case "suddenDeath":
      return "Sudden Death";
    case "finished":
      return `Ferdig: ${winner} vant`;
    case null:
      return "Kan ikke vises";
  }
}

export const dateText = (ms: number) =>
  new Date(ms).toLocaleString("nb-NO", {
    dateStyle: "medium",
    timeStyle: "short",
  });

/** A distance as typed, with a comma or a point, or null. */
export function parseDistance(text: string): number | null {
  const tidy = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(tidy) ? Number(tidy) : null;
}

/** What "undo" takes back. */
export const EVENT_NAMES: Record<TournamentEvent["type"], string> = {
  register: "påmeldingen",
  withdraw: "avmeldingen",
  start: "turneringsstarten",
  challenger: "valget av førsteutfordrer",
  opponent: "valget av motstander",
  duel: "duellen",
  gamble: "valget etter duellen",
  suddenDeath: "Sudden Death-omgangen",
};
