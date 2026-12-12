import { useCallback, useEffect, useState } from "react";

/** The screen's own lock, which not every browser's types or engine have. */
type Turnable = {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

const orientation = () => screen.orientation as Turnable | undefined;

/** Asks the screen to turn `way`; a browser that won't is left as it is. */
async function turn(way: string) {
  try {
    await orientation()?.lock?.(way);
  } catch {
    // Not full screen, or not installed: the browser decides.
  }
}

/**
 * The play screen's hold on the screen. While it is open the screen may
 * turn either way, even in an app that is otherwise portrait only; Full
 * screen fills the screen and turns it to landscape, and leaving full
 * screen lets it turn either way again. Closing the play screen gives the
 * screen back to the app. `can` is false where the browser has no full
 * screen at all, and in the installed game, which opens full screen.
 */
export function useFullscreen() {
  const [on, setOn] = useState(() => document.fullscreenElement != null);

  useEffect(() => {
    void turn("any");
    const changed = () => {
      const full = document.fullscreenElement != null;
      setOn(full);
      if (!full) void turn("any");
    };
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      try {
        orientation()?.unlock?.();
      } catch {
        // Nothing was locked.
      }
    };
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
        await turn("landscape");
      }
    } catch {
      // The browser said no: play on as it is.
    }
  }, []);

  const installed = window.matchMedia?.("(display-mode: fullscreen)").matches;
  return {
    can: document.fullscreenEnabled === true && !installed,
    on,
    toggle,
  };
}
