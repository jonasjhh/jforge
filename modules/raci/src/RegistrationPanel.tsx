import { useState, type FormEvent } from "react";
import {
  MAX_NAME_LENGTH,
  MIN_PLAYERS,
  type Player,
  type TournamentEvent,
} from "../shared";

interface Props {
  players: Player[];
  send(event: TournamentEvent): void;
}

export function RegistrationPanel({ players, send }: Props) {
  const [typed, setTyped] = useState("");
  const name = typed.trim();
  const taken = players.some(
    (p) => p.name.toLowerCase() === name.toLowerCase(),
  );

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name || taken) return;
    send({ type: "register", name });
    setTyped("");
  };

  return (
    <section className="panel">
      <h2>Påmelding ({players.length})</h2>
      <form className="entry" onSubmit={add}>
        <input
          aria-label="Navn"
          placeholder="Navn"
          autoComplete="off"
          maxLength={MAX_NAME_LENGTH}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button className="chip" disabled={!name || taken}>
          Legg til
        </button>
      </form>
      {taken && <p className="bad small">{name} er allerede påmeldt.</p>}
      <ul className="entrants">
        {players.map((p) => (
          <li key={p.id}>
            {p.name}
            <button
              className="link"
              aria-label={`Fjern ${p.name}`}
              onClick={() => send({ type: "withdraw", playerId: p.id })}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <button
        className="primary"
        disabled={players.length < MIN_PLAYERS}
        onClick={() => send({ type: "start" })}
      >
        Start turneringen
      </button>
    </section>
  );
}
