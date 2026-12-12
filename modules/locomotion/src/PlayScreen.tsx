import { crashMessage, type Level, type Speed } from "../shared";
import { Board } from "./Board";
import { useFullscreen } from "./useFullscreen";
import { useGame } from "./useGame";

interface PlayScreenProps {
  level: Level;
  speed: Speed;
  onLevels: () => void;
}

/** The board, as large as the screen lets it, under a thin bar. */
export function PlayScreen({ level, speed, onLevels }: PlayScreenProps) {
  const { game, start, flip, retry } = useGame(level, speed);
  const fullscreen = useFullscreen();
  const over = game.status === "won" || game.status === "lost";
  const arrived = game.trains.filter((t) => t.state === "arrived").length;

  return (
    <main className="play">
      <header className="play-head">
        <button type="button" className="secondary" onClick={onLevels}>
          ← Levels
        </button>
        <h1>{level.name}</h1>
        <p className="muted small" aria-live="polite">
          {arrived} of {game.trains.length} trains in
        </p>
        {game.status === "ready" && (
          <button type="button" className="primary" onClick={start}>
            Start
          </button>
        )}
        {fullscreen.can && (
          <button
            type="button"
            className="secondary"
            onClick={fullscreen.toggle}
          >
            {fullscreen.on ? "Exit full screen" : "Full screen"}
          </button>
        )}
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
            {game.crash && <p>{crashMessage(game, game.crash)}</p>}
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
    </main>
  );
}
