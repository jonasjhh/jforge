import { useEffect, useRef, useState, type FormEvent } from "react";
import { CODE_LENGTH, parseCode, type OverviewEntry } from "../shared";
import { statusText } from "./format";

interface Props {
  entry: OverviewEntry;
  onCancel(): void;
  onConfirm(): void;
}

/** Asks for the code to be typed, so that no slip of the finger deletes. */
export function DeleteDialog({ entry, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const confirmed = parseCode(typed) === entry.code;

  useEffect(() => dialog.current?.showModal(), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (confirmed) onConfirm();
  };

  return (
    <dialog ref={dialog} aria-label="Slett turnering" onClose={onCancel}>
      <form onSubmit={submit}>
        <h2>Slette {entry.code}?</h2>
        <p>{statusText(entry)}</p>
        <p className="muted small">
          {entry.players.join(", ") || "Ingen spillere"}
        </p>
        <p className="bad">
          Turneringen og alle poeng slettes for alle. Det kan ikke angres.
        </p>
        <label>
          Skriv {entry.code} for å bekrefte
          <input
            className="code-input"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={CODE_LENGTH}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
        <button type="button" className="secondary wide" onClick={onCancel}>
          Avbryt
        </button>
        <button className="secondary wide danger" disabled={!confirmed}>
          Slett for godt
        </button>
      </form>
    </dialog>
  );
}
