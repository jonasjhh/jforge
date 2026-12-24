import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PIN_HEADER, type OverviewEntry } from "../shared";
import { DeleteDialog } from "./DeleteDialog";
import { dateText, statusText } from "./format";

const PIN = "raci:pin";
const URL = "/api/raci/tournaments";

const REFUSALS: Record<number, string> = {
  401: "Feil PIN.",
  429: "For mange feil forsøk. Prøv igjen om et kvarter.",
  503: "Oversikten er ikke satt opp ennå: PIN mangler på serveren.",
};
const NO_ANSWER = "Fikk ikke kontakt med serveren. Prøv igjen.";

const ask = (pin: string, path = "", method = "GET") =>
  fetch(URL + path, {
    method,
    // Headers take only plain letters, a PIN may have others.
    headers: { [PIN_HEADER]: encodeURIComponent(pin) },
  });

interface Props {
  onOpen(code: string): void;
  onDeleted(code: string): void;
}

/** All tournaments, once the PIN is given; the phone remembers it. */
export function Overview({ onOpen, onDeleted }: Props) {
  const [pin, setPin] = useState(() => localStorage.getItem(PIN));
  const [typed, setTyped] = useState("");
  const [entries, setEntries] = useState<OverviewEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<OverviewEntry | null>(null);

  const refuse = useCallback((status: number) => {
    setError(REFUSALS[status] ?? NO_ANSWER);
    if (status !== 401) return;
    localStorage.removeItem(PIN);
    setPin(null);
    setEntries(null);
  }, []);

  const load = useCallback(
    async (withPin: string) => {
      try {
        const response = await ask(withPin);
        if (!response.ok) return refuse(response.status);
        const all = (await response.json()) as OverviewEntry[];
        localStorage.setItem(PIN, withPin);
        setPin(withPin);
        setError(null);
        setEntries(all.sort((a, b) => (b.changed ?? 0) - (a.changed ?? 0)));
      } catch {
        setError(NO_ANSWER);
      }
    },
    [refuse],
  );

  useEffect(() => {
    const known = localStorage.getItem(PIN);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sets state only once the server has answered
    if (known) void load(known);
  }, [load]);

  const enter = (e: FormEvent) => {
    e.preventDefault();
    void load(typed.trim());
    setTyped("");
  };

  const remove = async (code: string) => {
    setDeleting(null);
    try {
      const response = await ask(pin!, `/${code}`, "DELETE");
      if (!response.ok) return refuse(response.status);
      setEntries((all) => all && all.filter((entry) => entry.code !== code));
      onDeleted(code);
    } catch {
      setError(NO_ANSWER);
    }
  };

  return (
    <section className="panel" aria-label="Alle turneringer">
      <div className="top">
        <h2>Alle turneringer</h2>
        {pin && (
          <button className="link" onClick={() => void load(pin)}>
            Oppdater
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="bad">
          {error}
        </p>
      )}
      {!pin && (
        <form className="entry" onSubmit={enter}>
          <input
            type="password"
            aria-label="PIN"
            placeholder="PIN"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button className="chip" disabled={!typed.trim()}>
            Vis
          </button>
        </form>
      )}
      {entries?.length === 0 && <p className="muted">Ingen turneringer.</p>}
      {entries && entries.length > 0 && (
        <ul className="tournaments">
          {entries.map((entry) => (
            <li key={entry.code}>
              <button
                className="chip tournament"
                aria-label={`Åpne ${entry.code}`}
                onClick={() => onOpen(entry.code)}
              >
                <span>
                  <strong className="code">{entry.code}</strong>{" "}
                  {statusText(entry)}
                </span>
                <span className="muted small">
                  {entry.players.join(", ") || "Ingen spillere"}
                </span>
                {entry.changed !== null && (
                  <span className="muted small">
                    Sist endret {dateText(entry.changed)}
                  </span>
                )}
              </button>
              <button
                className="link"
                aria-label={`Slett ${entry.code}`}
                onClick={() => setDeleting(entry)}
              >
                Slett
              </button>
            </li>
          ))}
        </ul>
      )}
      {deleting && (
        <DeleteDialog
          entry={deleting}
          onCancel={() => setDeleting(null)}
          onConfirm={() => void remove(deleting.code)}
        />
      )}
    </section>
  );
}
