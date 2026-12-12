import { useCallback, useEffect, useState } from "react";

/** The screen's own lock, which not every browser's types or engine have. */
type Lockable = { lock?: (orientation: string) => Promise<void> };

/**
 * Fullscreen for the whole page, turned to landscape where the browser
 * lets it. `can` is false where the browser has no fullscreen at all, and
 * in the installed app, which opens full screen already.
 */
export function useFullscreen() {
  const [on, setOn] = useState(() => document.fullscreenElement != null);

  useEffect(() => {
    const changed = () => setOn(document.fullscreenElement != null);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
        await (screen.orientation as Lockable | undefined)?.lock?.("landscape");
      }
    } catch {
      // The browser said no, or can't turn: play on as it is.
    }
  }, []);

  const installed = window.matchMedia?.("(display-mode: fullscreen)").matches;
  return {
    can: document.fullscreenEnabled === true && !installed,
    on,
    toggle,
  };
}
