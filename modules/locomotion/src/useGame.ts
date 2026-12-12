import { useCallback, useEffect, useState } from "react";
import {
  flip,
  newGame,
  start,
  step,
  type Game,
  type Level,
  type Speed,
} from "../shared";

/** The longest step one frame takes, so a hidden tab does not leap ahead. */
const MAX_STEP = 0.1;

/** A game of `level` that runs on animation frames once started. */
export function useGame(level: Level, speed: Speed) {
  const [game, setGame] = useState(() => newGame(level, speed));
  const running = game.status === "running";

  useEffect(() => {
    if (!running) return;
    let last: number | null = null;
    let frame = requestAnimationFrame(function tick(now) {
      const seconds = last === null ? 0 : (now - last) / 1000;
      last = now;
      setGame((g) => step(g, Math.min(seconds, MAX_STEP)));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  return {
    game,
    start: useCallback(() => setGame((g: Game) => start(g)), []),
    flip: useCallback((id: string) => setGame((g: Game) => flip(g, id)), []),
    retry: useCallback(() => setGame(newGame(level, speed)), [level, speed]),
  };
}
