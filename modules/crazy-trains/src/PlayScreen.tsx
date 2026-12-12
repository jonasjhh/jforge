import { crashMessage, type Level, type Speed } from "../shared";
import { Board } from "./Board";
import { useFullscreen } from "./useFullscreen";
import { useGame } from "./useGame";

interface PlayScreenProps {
  level: Level;
  speed: Speed;
  onLevels: () => void;
}

/**
 * The board, as large as the screen lets it, with a few small buttons
 * floating over its corners. The level's name is on the start screen.
 */
export function PlayScreen({ level, speed, onLevels }: PlayScreenProps) {
  const { game, start, flip, retry } = useGame(level, speed);
  const fullscreen = useFullscreen();
  const over = game.status === "won" || game.status === "lost";
  const arrived = game.trains.filter((t) => t.state === "arrived").length;

  return (
    <main className="play">
      <div className="board-wrap">
        <Board game={game} onFlip={flip} />
      </div>

      <button
        type="button"
        className="hud hud-back"
        aria-label="Back to levels"
        onClick={onLevels}
      >
        ←
      </button>
      <p className="hud hud-count" aria-live="polite">
        {arrived} of {game.trains.length} trains in
      </p>
      {fullscreen.can && (
        <button
          type="button"
          className="hud hud-full"
          aria-label={fullscreen.on ? "Exit full screen" : "Full screen"}
          onClick={fullscreen.toggle}
        >
          {fullscreen.on ? "⤡" : "⤢"}
        </button>
      )}
      {game.status === "ready" && (
        <button type="button" className="hud hud-start" onClick={start}>
          Start
        </button>
      )}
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
    </main>
  );
}
