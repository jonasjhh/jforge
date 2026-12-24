import { useState, type FormEvent } from "react";
import { CODE_LENGTH, parseCode } from "../shared";
import { Overview } from "./Overview";
import { lastCode } from "./lastCode";

interface Props {
  onOpen(code: string): void;
}

export function HomeScreen({ onOpen }: Props) {
  const [last, setLast] = useState(lastCode.get);
  const [typed, setTyped] = useState("");
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const code = parseCode(typed);

  const create = async () => {
    setCreating(true);
    setFailed(false);
    try {
      const response = await fetch("/api/raci/tournaments", { method: "POST" });
      if (!response.ok) throw new Error("not created");
      onOpen(((await response.json()) as { code: string }).code);
    } catch {
      setFailed(true);
      setCreating(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (code) onOpen(code);
  };

  return (
    <main className="page">
      <h1>RACI</h1>
      <p className="muted">Poengføring for putteturneringen.</p>

      {last && (
        <button className="primary" onClick={() => onOpen(last)}>
          Fortsett {last}
        </button>
      )}
      <button
        className={last ? "secondary wide" : "primary"}
        disabled={creating}
        onClick={() => void create()}
      >
        Ny turnering
      </button>
      {failed && (
        <p role="alert" className="bad">
          Fikk ikke opprettet turneringen. Sjekk nettet og prøv igjen.
        </p>
      )}

      <form className="panel" onSubmit={join}>
        <h2>Bli med på en turnering</h2>
        <div className="entry">
          <input
            aria-label="Turneringskode"
            placeholder="Kode"
            className="code-input"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={CODE_LENGTH}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button className="chip" disabled={!code}>
            Bli med
          </button>
        </div>
      </form>

      <Overview
        onOpen={onOpen}
        onDeleted={(deleted) => {
          lastCode.forget(deleted);
          setLast(lastCode.get());
        }}
      />
    </main>
  );
}
