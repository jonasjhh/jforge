import { useState } from "react";
import {
  MAX_DISTANCE,
  MIN_DISTANCE,
  challengerWins,
  countingDistance,
  type Player,
  type Putt,
  type TournamentEvent,
} from "../shared";
import { HitToggle } from "./HitToggle";
import { metres, parseDistance, signedMetres } from "./format";

interface Entry {
  distance: string;
  hit: boolean | null;
}

const EMPTY: Entry = { distance: "", hit: null };

const QUICK_DISTANCES = Array.from(
  { length: MAX_DISTANCE - MIN_DISTANCE + 1 },
  (_, i) => MIN_DISTANCE + i,
);

/** The distance typed, when the rules allow it. */
function validDistance(text: string): number | null {
  const distance = parseDistance(text);
  return distance !== null &&
    distance >= MIN_DISTANCE &&
    distance <= MAX_DISTANCE
    ? distance
    : null;
}

function toPutt({ distance: text, hit }: Entry): Putt | null {
  const distance = validDistance(text);
  return distance === null || hit === null ? null : { distance, hit };
}

interface Props {
  duel: number;
  challenger: Player;
  opponent: Player;
  send(event: TournamentEvent): void;
}

export function DuelPanel({ duel, challenger, opponent, send }: Props) {
  const [first, setFirst] = useState(EMPTY);
  const [second, setSecond] = useState(EMPTY);
  const putts = [toPutt(first), toPutt(second)] as const;
  const [a, b] = putts;
  const winner =
    a &&
    b &&
    (challengerWins(a, challenger.handicap, b, opponent.handicap)
      ? challenger
      : opponent);

  return (
    <section className="panel">
      <h2>Duell {duel}</h2>
      <PuttEntry
        player={challenger}
        role="Utfordrer"
        entry={first}
        onChange={setFirst}
      />
      <PuttEntry
        player={opponent}
        role="Motstander"
        entry={second}
        onChange={setSecond}
      />
      <p role="status" className="verdict">
        {winner ? `${winner.name} vinner duellen` : "Fyll inn begge puttene"}
      </p>
      <button
        className="primary"
        disabled={!winner}
        onClick={() =>
          a && b && send({ type: "duel", challenger: a, opponent: b })
        }
      >
        Registrer duellen
      </button>
    </section>
  );
}

interface PuttEntryProps {
  player: Player;
  role: string;
  entry: Entry;
  onChange(entry: Entry): void;
}

function PuttEntry({ player, role, entry, onChange }: PuttEntryProps) {
  const distance = validDistance(entry.distance);
  const setDistance = (text: string) => onChange({ ...entry, distance: text });

  return (
    <div className="putt" role="group" aria-label={player.name}>
      <h3>
        {player.name}{" "}
        <span className="muted small">
          {role}, handikap {signedMetres(player.handicap)}
        </span>
      </h3>
      <div className="distances">
        {QUICK_DISTANCES.map((d) => (
          <button
            key={d}
            className={distance === d ? "chip selected" : "chip"}
            aria-label={metres(d)}
            aria-pressed={distance === d}
            onClick={() => setDistance(String(d))}
          >
            {d}
          </button>
        ))}
      </div>
      <div className="putt-row">
        <label className="distance">
          <input
            aria-label={`Distanse for ${player.name}`}
            inputMode="decimal"
            autoComplete="off"
            value={entry.distance}
            onChange={(e) => setDistance(e.target.value)}
          />{" "}
          m
        </label>
        <HitToggle
          label={`Putten til ${player.name}`}
          hit={entry.hit}
          onChange={(hit) => onChange({ ...entry, hit })}
        />
      </div>
      <p className="muted small">
        {distance !== null
          ? `Teller som ${metres(countingDistance(distance, player.handicap))}`
          : `Velg ${MIN_DISTANCE}–${MAX_DISTANCE} m`}
      </p>
    </div>
  );
}
