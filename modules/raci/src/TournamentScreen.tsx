import { useEffect, useState } from "react";
import { ROUNDS, playerById } from "../shared";
import { EVENT_NAMES, pointsText } from "./format";
import { PhasePanel } from "./PhasePanel";
import { lastCode } from "./lastCode";
import { Standings } from "./Standings";
import { useTournament } from "./useTournament";

interface Props {
  code: string;
  onLeave(): void;
}

export function TournamentScreen({ code, onLeave }: Props) {
  const live = useTournament(code);
  const { connection, log, tournament } = live;
  const [copied, setCopied] = useState(false);

  const gone = connection === "missing" || connection === "deleted";
  useEffect(() => {
    if (gone) lastCode.forget(code);
  }, [gone, code]);

  const share = async () => {
    const link = `${location.origin}/raci/${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "RACI", url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } catch {
      // Closed without sharing; the code stands in the header all the same.
    }
  };

  const header = (
    <header className="top">
      <button className="link" onClick={onLeave}>
        ← Forsiden
      </button>
      <strong className="code">{code}</strong>
      <button className="link" onClick={() => void share()}>
        {copied ? "Lenke kopiert" : "Del"}
      </button>
    </header>
  );

  if (gone) {
    return (
      <main className="page">
        {header}
        <p role="alert">
          {connection === "deleted"
            ? `Turneringen ${code} er slettet.`
            : `Fant ingen turnering med koden ${code}.`}
        </p>
      </main>
    );
  }
  if (!log || !tournament) {
    return (
      <main className="page">
        {header}
        <p role="status">
          {log
            ? "Turneringen kan ikke vises. Last inn siden på nytt."
            : "Kobler til …"}
        </p>
      </main>
    );
  }

  const { phase, bounty } = tournament;
  const last = log.events.at(-1);
  const locked = connection !== "live" || live.busy;
  const playing = phase.name !== "registration";

  const undo = () => {
    if (last && window.confirm(`Angre ${EVENT_NAMES[last.type]}?`)) live.undo();
  };

  return (
    <main className="page">
      {header}
      {connection !== "live" && (
        <p role="status" className="notice">
          Mistet forbindelsen. Kobler til igjen …
        </p>
      )}
      {live.rejected && (
        <p role="alert" className="notice">
          Ikke registrert: en annen telefon kom først, eller valget var ugyldig.
          Dette er stillingen nå.
        </p>
      )}

      {playing && (
        <dl className="facts">
          <div>
            <dt>Runde</dt>
            <dd>
              {tournament.round} av {ROUNDS}
            </dd>
          </div>
          <div>
            <dt>Jackpot</dt>
            <dd>{pointsText(tournament.jackpot)}</dd>
          </div>
          <div>
            <dt>Dusør</dt>
            <dd>
              {bounty
                ? `${bounty.points} på ${playerById(tournament, bounty.playerId)!.name}`
                : "Ingen"}
            </dd>
          </div>
        </dl>
      )}

      <fieldset className="controls" disabled={locked}>
        <PhasePanel
          tournament={tournament}
          revision={log.revision}
          send={live.send}
        />
        {last && (
          <button className="secondary wide" onClick={undo}>
            Angre {EVENT_NAMES[last.type]}
          </button>
        )}
      </fieldset>

      {playing && <Standings tournament={tournament} />}
    </main>
  );
}
