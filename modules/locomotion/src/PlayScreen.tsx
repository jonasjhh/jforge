import type { Level, Speed } from "../shared";
import { Board } from "./Board";
import { useGame } from "./useGame";

interface PlayScreenProps {
  level: Level;
  speed: Speed;
  onLevels: () => void;
}

export function PlayScreen({ level, speed, onLevels }: PlayScreenProps) {
  const { game, start, flip, retry } = useGame(level, speed);
  const over = game.status === "won" || game.status === "lost";
  const arrived = game.trains.filter((t) => t.state === "arrived").length;

  return (
    <main className="page play">
      <header className="play-head">
        <button type="button" className="secondary" onClick={onLevels}>
          ← Levels
        </button>
        <h1>{level.name}</h1>
        <p className="muted small" aria-live="polite">
          {arrived} of {game.trains.length} trains in
        </p>
      </header>

      <div className="board-wrap">
        <Board game={game} onFlip={flip} />
        {over && (
          <div
            className={`result ${game.status}`}
            role="dialog"
            aria-label={game.status === "won" ? "Level cleared" : "Crash"}
          >
            <h2>{game.status === "won" ? "All trains in!" : "Crash!"}</h2>
            <div className="button-row">
              <button type="button" className="secondary" onClick={onLevels}>
                Levels
              </button>
              <button type="button" className="primary" onClick={retry}>
                {game.status === "won" ? "Play again" : "Retry"}
              </button>
            </div>
          </div>
        )}
      </div>

      {game.status === "ready" && (
        <div className="button-row">
          <button type="button" className="primary" onClick={start}>
            Start
          </button>
        </div>
      )}
      <p className="muted small">
        Tap a switch to throw it. Each train wears the colour of the station it
        is bound for: lead it onto that station's platform, and past the others.
        A switch with a train on its points cannot be thrown.
      </p>
    </main>
  );
}
