import { SPEEDS, type Level, type Speed } from "../shared";
import { meta } from "../meta";

interface StartScreenProps {
  levels: readonly Level[];
  speed: Speed;
  onSpeed: (speed: Speed) => void;
  sound: boolean;
  onSound: (on: boolean) => void;
  onPlay: (level: Level) => void;
}

const LABELS: Record<Speed, string> = {
  slow: "Slow",
  normal: "Normal",
  fast: "Fast",
};

export function StartScreen({
  levels,
  speed,
  onSpeed,
  sound,
  onSound,
  onPlay,
}: StartScreenProps) {
  return (
    <main className="page">
      <a className="back" href="/">
        ← jforge
      </a>
      <h1>{meta.title}</h1>
      <p className="muted">{meta.description}</p>

      <section className="panel">
        <h2>How to play</h2>
        <p className="muted small">
          Tap a switch to throw it. Each train wears the colour of the station
          it is bound for: lead it there, and it pulls in at the platform on its
          own, passing every other station. Set each switch before a train gets
          there, from whichever side it comes: a train that meets one set the
          other way crashes. A switch with a train on it can't be thrown.
        </p>
      </section>

      <section className="panel">
        <h2>Speed</h2>
        <div className="segmented" role="radiogroup" aria-label="Speed">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={s === speed}
              className={s === speed ? "selected" : ""}
              onClick={() => onSpeed(s)}
            >
              {LABELS[s]}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Sound</h2>
        <div className="segmented" role="radiogroup" aria-label="Sound">
          {[true, false].map((on) => (
            <button
              key={String(on)}
              type="button"
              role="radio"
              aria-checked={on === sound}
              className={on === sound ? "selected" : ""}
              onClick={() => onSound(on)}
            >
              {on ? "On" : "Off"}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Levels</h2>
        <ul className="levels">
          {levels.map((level) => (
            <li key={level.id}>
              <button
                type="button"
                className="primary"
                onClick={() => onPlay(level)}
              >
                {level.id}. {level.name}
              </button>
              <span className="muted small">
                {level.stations.length} stations, {level.trains.length} trains
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
