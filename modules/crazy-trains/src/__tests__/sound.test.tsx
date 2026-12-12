// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { loadSound, saveSound, useAllAboard } from "../sound";

/** A stand-in for the browser's Audio: `allowed` says whether it may play. */
function fakeAudio(allowed: () => boolean) {
  const play = vi.fn(() =>
    allowed() ? Promise.resolve() : Promise.reject(new Error("blocked")),
  );
  const pause = vi.fn();
  vi.stubGlobal(
    "Audio",
    vi.fn(function Audio() {
      return { play, pause };
    }),
  );
  return { play, pause };
}

/** Lets the play promises settle. */
const settle = () => act(() => Promise.resolve());

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useAllAboard", () => {
  it("given sound on and a browser that allows it, when the game launches, then all aboard plays once", async () => {
    const { play } = fakeAudio(() => true);

    renderHook(() => useAllAboard(true));
    await settle();
    document.dispatchEvent(new Event("click"));
    await settle();

    expect(play).toHaveBeenCalledTimes(1);
  });

  it("given a browser that blocks sound until a tap, when the player taps, then all aboard plays then", async () => {
    let tapped = false;
    const { play } = fakeAudio(() => tapped);
    renderHook(() => useAllAboard(true));
    await settle();

    tapped = true;
    document.dispatchEvent(new Event("click"));
    await settle();
    document.dispatchEvent(new KeyboardEvent("keydown"));
    await settle();

    expect(play).toHaveBeenCalledTimes(2);
  });

  it("given sound off, when the game launches, then nothing plays", () => {
    const { play } = fakeAudio(() => true);

    renderHook(() => useAllAboard(false));

    expect(play).not.toHaveBeenCalled();
  });

  it("given all aboard playing, when sound is turned off, then it stops and doesn't play again when turned on", async () => {
    const { play, pause } = fakeAudio(() => true);
    const { rerender } = renderHook(({ on }) => useAllAboard(on), {
      initialProps: { on: true },
    });
    await settle();

    rerender({ on: false });
    rerender({ on: true });

    expect(pause).toHaveBeenCalled();
    expect(play).toHaveBeenCalledTimes(1);
  });
});

describe("the sound choice", () => {
  it("given nothing saved, when it is loaded, then sound is on", () => {
    const sound = loadSound();

    expect(sound).toBe(true);
  });

  it("given sound turned off, when it is loaded again, then it is off", () => {
    saveSound(false);

    const sound = loadSound();

    expect(sound).toBe(false);
  });

  it("given storage that throws, when the choice is saved and loaded, then sound is on and nothing breaks", () => {
    const fail = () => {
      throw new Error("no");
    };
    vi.stubGlobal("localStorage", { getItem: fail, setItem: fail });

    saveSound(false);
    const sound = loadSound();

    expect(sound).toBe(true);
  });
});
