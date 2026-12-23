import {
  lastPlaced,
  opponentsFor,
  playerById,
  type Player,
  type Tournament,
  type TournamentEvent,
} from "../shared";
import { DuelPanel } from "./DuelPanel";
import { GamblePanel } from "./GamblePanel";
import { RegistrationPanel } from "./RegistrationPanel";
import { SuddenDeathPanel } from "./SuddenDeathPanel";
import { names, pointsText, signedMetres } from "./format";

interface Props {
  tournament: Tournament;
  revision: number;
  send(event: TournamentEvent): void;
}

/** What is to be registered now. Panels where something is half filled in
 * are keyed by the revision, so they start afresh when the state moves on. */
export function PhasePanel({ tournament: t, revision, send }: Props) {
  const { phase } = t;
  switch (phase.name) {
    case "registration":
      return <RegistrationPanel players={t.players} send={send} />;
    case "challenger":
      return (
        <PlayerPicker
          title="Hvem er førsteutfordrer?"
          hint={
            t.round === 1
              ? "Den antatt beste spilleren starter."
              : `${names(lastPlaced(t))} har færrest poeng og bestemmer.`
          }
          players={t.players}
          onPick={(playerId) => send({ type: "challenger", playerId })}
        />
      );
    case "opponent":
      return (
        <PlayerPicker
          title={`Duell ${t.duel}: hvem utfordrer ${playerById(t, phase.challengerId)!.name}?`}
          players={opponentsFor(t, phase.challengerId)}
          onPick={(playerId) => send({ type: "opponent", playerId })}
        />
      );
    case "duel":
      return (
        <DuelPanel
          key={revision}
          duel={t.duel}
          challenger={playerById(t, phase.challengerId)!}
          opponent={playerById(t, phase.opponentId)!}
          send={send}
        />
      );
    case "gamble":
      return (
        <GamblePanel
          key={revision}
          winner={playerById(t, phase.winnerId)!}
          loser={playerById(t, phase.loserId)!}
          points={phase.points}
          bounty={phase.bounty}
          jackpot={t.jackpot}
          send={send}
        />
      );
    case "suddenDeath":
      return (
        <SuddenDeathPanel
          key={revision}
          players={phase.playerIds.map((id) => playerById(t, id)!)}
          distance={phase.distance}
          send={send}
        />
      );
    case "finished": {
      const winner = playerById(t, phase.winnerId)!;
      return (
        <section className="panel champion">
          <h2>Turneringsvinner</h2>
          <p className="champion-name">{winner.name}</p>
          <p className="muted">{pointsText(winner.total)}</p>
        </section>
      );
    }
  }
}

interface PickerProps {
  title: string;
  hint?: string;
  players: Player[];
  onPick(id: string): void;
}

function PlayerPicker({ title, hint, players, onPick }: PickerProps) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {hint && <p className="muted">{hint}</p>}
      <div className="picker">
        {players.map((p) => (
          <button key={p.id} className="chip" onClick={() => onPick(p.id)}>
            {p.name}{" "}
            <span className="muted small">{signedMetres(p.handicap)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
