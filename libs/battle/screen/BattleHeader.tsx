import { nextSpeed, type BattleSpeed } from "./battleSpeed";

interface BattleHeaderProps {
  /** The way out's label. */
  exitLabel: string;
  onExit: () => void;
  seed: number;
  over: boolean;
  /** Starts the battle over; left out until it is offered. */
  onRetry?: () => void;
  speed: BattleSpeed;
  onToggleSpeed: () => void;
  onPause: () => void;
}

/** The battle's top bar: the way out, the seed, restart, speed and pause. */
export function BattleHeader({
  exitLabel,
  onExit,
  seed,
  over,
  onRetry,
  speed,
  onToggleSpeed,
  onPause,
}: BattleHeaderProps) {
  return (
    <header className="battle-header">
      <button type="button" className="link" onClick={onExit}>
        {exitLabel}
      </button>
      <span className="header-end">
        <span className="muted">Seed {seed}</span>
        {!over && onRetry && (
          <button
            type="button"
            className="speed-button"
            aria-label="Restart battle"
            title="Restart battle"
            onClick={onRetry}
          >
            ↺
          </button>
        )}
        {!over && (
          <button
            type="button"
            className="speed-button"
            aria-label={`Battle speed ${speed}×, tap for ${nextSpeed(speed)}×`}
            onClick={onToggleSpeed}
          >
            {speed}×
          </button>
        )}
        {!over && (
          <button
            type="button"
            className="pause-button"
            aria-label="Pause"
            onClick={onPause}
          >
            <span className="pause-icon" aria-hidden="true" />
          </button>
        )}
      </span>
    </header>
  );
}
