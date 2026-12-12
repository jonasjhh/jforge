// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useFullscreen } from "../useFullscreen";

const own: [object, string][] = [];

/** Gives `target` a stand-in property for one test. */
function stub(target: object, key: string, value: unknown) {
  Object.defineProperty(target, key, { value, configurable: true });
  own.push([target, key]);
}

afterEach(() => {
  cleanup();
  for (const [target, key] of own.splice(0)) {
    delete (target as Record<string, unknown>)[key];
  }
  vi.restoreAllMocks();
});

describe("useFullscreen", () => {
  it("given a browser with no fullscreen, when the hook runs, then it can't go full screen", () => {
    stub(document, "fullscreenEnabled", false);

    const { result } = renderHook(() => useFullscreen());

    expect(result.current.can).toBe(false);
    expect(result.current.on).toBe(false);
  });

  it("given the installed app, which opens full screen, when the hook runs, then it offers no full screen", () => {
    stub(document, "fullscreenEnabled", true);
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);

    const { result } = renderHook(() => useFullscreen());

    expect(result.current.can).toBe(false);
  });

  it("given a browser with fullscreen, when it is toggled, then the page goes full screen and turns to landscape", async () => {
    stub(document, "fullscreenEnabled", true);
    const request = vi.fn(() => Promise.resolve());
    const lock = vi.fn(() => Promise.resolve());
    stub(document.documentElement, "requestFullscreen", request);
    stub(screen, "orientation", { lock });
    const { result } = renderHook(() => useFullscreen());

    await act(() => result.current.toggle());

    expect(result.current.can).toBe(true);
    expect(request).toHaveBeenCalled();
    expect(lock).toHaveBeenCalledWith("landscape");
  });

  it("given the page full screen, when the browser says so and it is toggled, then it is on and then leaves", async () => {
    const exit = vi.fn(() => Promise.resolve());
    stub(document, "exitFullscreen", exit);
    const { result } = renderHook(() => useFullscreen());
    stub(document, "fullscreenElement", document.documentElement);

    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    await act(() => result.current.toggle());

    expect(result.current.on).toBe(true);
    expect(exit).toHaveBeenCalled();
  });

  it("given the play screen opening, when the hook runs, then the screen may turn either way", () => {
    const lock = vi.fn(() => Promise.resolve());
    stub(screen, "orientation", { lock });

    renderHook(() => useFullscreen());

    expect(lock).toHaveBeenCalledWith("any");
  });

  it("given full screen in landscape, when the page leaves full screen, then the screen may turn either way again", () => {
    const lock = vi.fn(() => Promise.resolve());
    stub(screen, "orientation", { lock });
    renderHook(() => useFullscreen());
    stub(document, "fullscreenElement", null);
    lock.mockClear();

    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });

    expect(lock).toHaveBeenCalledWith("any");
  });

  it("given the play screen open, when it closes, then the screen is given back to the app", () => {
    const unlock = vi.fn();
    stub(screen, "orientation", {
      lock: vi.fn(() => Promise.resolve()),
      unlock,
    });
    const { unmount } = renderHook(() => useFullscreen());

    unmount();

    expect(unlock).toHaveBeenCalled();
  });

  it("given a browser that throws on unlock, when the play screen closes, then nothing breaks", () => {
    stub(screen, "orientation", {
      lock: vi.fn(() => Promise.reject(new Error("no"))),
      unlock: () => {
        throw new Error("no");
      },
    });
    const { unmount } = renderHook(() => useFullscreen());

    const close = () => unmount();

    expect(close).not.toThrow();
  });

  it("given a browser that refuses fullscreen, when it is toggled, then play goes on", async () => {
    stub(document, "fullscreenElement", null);
    stub(
      document.documentElement,
      "requestFullscreen",
      vi.fn(() => Promise.reject(new Error("no"))),
    );
    const { result } = renderHook(() => useFullscreen());

    const toggle = act(() => result.current.toggle());

    await expect(toggle).resolves.toBeUndefined();
  });
});
