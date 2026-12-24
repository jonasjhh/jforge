import { useState, type FormEvent } from "react";
import { MAX_PIN_LENGTH, MIN_PIN_LENGTH, parsePin } from "../shared";

interface Props {
  /** What the button says. */
  action: string;
  onChoose(pin: string): void;
}

/** A new PIN, typed twice since it can't be seen, nor asked for later. */
export function ChoosePin({ action, onChoose }: Props) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const pin = parsePin(first);
  const same = first.trim() === second.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pin && same) onChoose(pin);
  };

  return (
    <form className="choose-pin" onSubmit={submit}>
      <input
        type="password"
        aria-label="Ny PIN"
        placeholder={`Ny PIN, minst ${MIN_PIN_LENGTH} tegn`}
        autoComplete="off"
        maxLength={MAX_PIN_LENGTH}
        value={first}
        onChange={(e) => setFirst(e.target.value)}
      />
      <input
        type="password"
        aria-label="Gjenta PIN"
        placeholder="Gjenta PIN"
        autoComplete="off"
        maxLength={MAX_PIN_LENGTH}
        value={second}
        onChange={(e) => setSecond(e.target.value)}
      />
      {second && !same && <p className="bad small">PIN-ene er ulike.</p>}
      <button className="chip" disabled={!pin || !same}>
        {action}
      </button>
    </form>
  );
}
