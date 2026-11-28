import { useEffect } from "react";
import { pauseKeyAction } from "./pauseKeys";

/**
 * Pausing from outside the screen's buttons: P or Space toggles it (Escape
 * resumes) on a keyboard, and leaving the app pauses so the battle doesn't
 * carry on the moment the player comes back.
 */
export function usePauseControls(
  setPaused: (update: (paused: boolean) => boolean) => void,
  over: boolean,
) {
  useEffect(() => {
    if (over) return;
    const onVisibility = () => {
      if (document.hidden) setPaused(() => true);
    };
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const action = pauseKeyAction({
        key: e.key,
        repeat: e.repeat,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        onControl: !!target?.closest?.("button, input, select, textarea"),
      });
      if (action === "toggle") {
        e.preventDefault();
        setPaused((paused) => !paused);
      } else if (action === "resume") {
        setPaused(() => false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKey);
    };
  }, [setPaused, over]);
}
