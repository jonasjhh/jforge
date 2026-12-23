import { useState } from "react";
import type { Player, TournamentEvent } from "../shared";
import { HitToggle } from "./HitToggle";
import { metres } from "./format";

interface Props {
  players: Player[];
  distance: number;
  send(event: TournamentEvent): void;
}

export function SuddenDeathPanel({ players, distance, send }: Props) {
  const [hits, setHits] = useState<Record<string, boolean>>({});

  return (
    <section className="panel">
      <h2>Sudden Death: {metres(distance)}</h2>
      <p className="muted">Alle kaster én putt, uten handikap.</p>
      {players.map((p) => (
        <div key={p.id} className="putt-row">
          <span>{p.name}</span>
          <HitToggle
            label={`Putten til ${p.name}`}
            hit={hits[p.id] ?? null}
            onChange={(hit) => setHits({ ...hits, [p.id]: hit })}
          />
        </div>
      ))}
      <button
        className="primary"
        disabled={players.some((p) => hits[p.id] === undefined)}
        onClick={() =>
          send({
            type: "suddenDeath",
            hits: players.filter((p) => hits[p.id]).map((p) => p.id),
          })
        }
      >
        Registrer omgangen
      </button>
    </section>
  );
}
