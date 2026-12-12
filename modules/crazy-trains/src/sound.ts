import { useEffect, useRef } from "react";
import allAboardClip from "./assets/all-aboard.mp3";

const KEY = "crazy-trains:sound";

/** Whether the player wants sound: on unless they turned it off here. */
export function loadSound(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Remembers the player's sound choice on this device. */
export function saveSound(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Private browsing or storage full: the choice lasts this visit only.
  }
}

/**
 * "All aboard!" once per launch, while sound is on. It plays at once when
 * the browser lets it (the tap that opened the game in jforge counts, on
 * most), or else on the player's first tap or key in the game.
 */
export function useAllAboard(on: boolean): void {
  const played = useRef(false);

  useEffect(() => {
    if (!on || played.current) return;
    const audio = new Audio(allAboardClip);
    const play = () => {
      audio.play().then(
        () => {
          played.current = true;
          stopWaiting();
        },
        () => {
          // Not allowed yet: wait for a tap.
        },
      );
    };
    const stopWaiting = () => {
      document.removeEventListener("click", play);
      document.removeEventListener("keydown", play);
    };
    document.addEventListener("click", play);
    document.addEventListener("keydown", play);
    play();
    return () => {
      stopWaiting();
      audio.pause();
    };
  }, [on]);
}
