import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PIN_HEADER, type OverviewEntry } from "../shared";
import { ChoosePin } from "./ChoosePin";
import { DeleteDialog } from "./DeleteDialog";
import { dateText, statusText } from "./format";

const PIN = "raci:pin";
const API = "/api/raci";

const REFUSALS: Record<number, string> = {
  401: "Feil PIN.",
  429: "For mange feil forsøk. Prøv igjen om et kvarter.",
};
const NO_ANSWER = "Fikk ikke kontakt med serveren. Prøv igjen.";

const ask = (pin: string | null, path: string, init: RequestInit = {}) =>
  fetch(API + path, {
    ...init,
    // Headers take only plain letters, a PIN may have others.
    headers: { [PIN_HEADER]: encodeURIComponent(pin ?? "") },
  });

/** What stands between this phone and the list: the server hasn't said yet,
 * nobody has chosen a PIN, it is to be typed, or nothing. */
type Access = "unknown" | "choose" | "type" | "open";

interface Props {
  onOpen(code: string): void;
  onDeleted(code: string): void;
}

/** All tournaments, once the PIN is given; the phone remembers it. */
export function Overview({ onOpen, onDeleted }: Props) {
  const [access, setAccess] = useState<Access>("unknown");
  const [typed, setTyped] = useState("");
  const [entries, setEntries] = useState<OverviewEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<OverviewEntry | null>(null);
  const [changing, setChanging] = useState(false);

  const refuse = useCallback((status: number, pin: string | null) => {
    // Without a PIN given, being asked for it is no error.
    const asked = status === 428 || (status === 401 && !pin);
    setError(asked ? null : (REFUSALS[status] ?? NO_ANSWER));
    if (status !== 401 && status !== 428) return;
    localStorage.removeItem(PIN);
    setChanging(false);
    setAccess(status === 428 ? "choose" : "type");
  }, []);

  const load = useCallback(
    async (pin: string | null) => {
      try {
        const response = await ask(pin, "/tournaments");
        if (!response.ok) return refuse(response.status, pin);
        const all = (await response.json()) as OverviewEntry[];
        if (pin) localStorage.setItem(PIN, pin);
        setError(null);
        setEntries(all.sort((a, b) => (b.changed ?? 0) - (a.changed ?? 0)));
        setAccess("open");
      } catch {
        setError(NO_ANSWER);
      }
    },
    [refuse],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sets state only once the server has answered
    void load(localStorage.getItem(PIN));
  }, [load]);

  const enter = (e: FormEvent) => {
    e.preventDefault();
    void load(typed.trim());
    setTyped("");
  };

  const choose = async (next: string) => {
    const current = localStorage.getItem(PIN);
    try {
      const response = await ask(current, "/pin", {
        method: "PUT",
        body: next,
      });
      if (response.ok) {
        setChanging(false);
        return await load(next);
      }
      refuse(response.status, current);
      if (access === "choose" && response.status === 401) {
        setError("Noen andre valgte PIN først. Skriv den for å se oversikten.");
      }
    } catch {
      setError(NO_ANSWER);
    }
  };

  const remove = async (code: string) => {
    setDeleting(null);
    try {
      const pin = localStorage.getItem(PIN);
      const response = await ask(pin, `/tournaments/${code}`, {
        method: "DELETE",
      });
      if (!response.ok) return refuse(response.status, pin);
      setEntries((all) => all.filter((entry) => entry.code !== code));
      onDeleted(code);
    } catch {
      setError(NO_ANSWER);
    }
  };

  return (
    <section className="panel" aria-label="Alle turneringer">
      <div className="top">
        <h2>Alle turneringer</h2>
        {(access === "open" || access === "unknown") && (
          <button
            className="link"
            onClick={() => void load(localStorage.getItem(PIN))}
          >
            Oppdater
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="bad">
          {error}
        </p>
      )}
      {access === "choose" && (
        <>
          <p className="muted">
            Velg en PIN for å se og slette turneringer. Alle som skal inn hit,
            må skrive den samme.
          </p>
          <ChoosePin action="Velg PIN" onChoose={(pin) => void choose(pin)} />
        </>
      )}
      {access === "type" && (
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
      {access === "open" && entries.length === 0 && (
        <p className="muted">Ingen turneringer.</p>
      )}
      {access === "open" && entries.length > 0 && (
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
      {access === "open" &&
        (changing ? (
          <>
            <ChoosePin action="Bytt PIN" onChoose={(pin) => void choose(pin)} />
            <button
              className="secondary wide"
              onClick={() => setChanging(false)}
            >
              Avbryt
            </button>
          </>
        ) : (
          <button className="link" onClick={() => setChanging(true)}>
            Bytt PIN
          </button>
        ))}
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
