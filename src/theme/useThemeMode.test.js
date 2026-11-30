import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { THEMES } from "./themes";
import { THEME_KEY, useThemeMode } from "./useThemeMode";

/**
 * Theme persistence failure paths (R23.3, R23.4).
 *
 * Safari private mode and blocked third-party storage make `localStorage`
 * throw on *access*, not only on write, so an unguarded read takes the whole
 * page down before anything renders. These cases pin the guard at both ends:
 * a throwing read falls back to dark, and a throwing write still applies the
 * mode to the document. Both are invisible in normal development, which is
 * why they are tested rather than left to review.
 */

/** jsdom serialises a hex `style` value back as `rgb(r, g, b)`. */
function hexToRgb(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Make one Storage method throw the way a privacy mode does. */
function breakStorage(method) {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  });
}

const root = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root().className = "";
  root().style.cssText = "";
});

afterEach(() => vi.restoreAllMocks());

describe("useThemeMode persistence", () => {
  it("restores a stored light preference", () => {
    localStorage.setItem(THEME_KEY, "light");

    expect(renderHook(() => useThemeMode()).result.current[0]).toBe("light");
  });

  it("defaults to dark with nothing stored", () => {
    expect(renderHook(() => useThemeMode()).result.current[0]).toBe("dark");
  });

  it("treats an unrecognised stored value as dark rather than honouring it", () => {
    localStorage.setItem(THEME_KEY, "SEPIA");

    expect(renderHook(() => useThemeMode()).result.current[0]).toBe("dark");
  });

  it("toggles between the two modes and persists the choice", () => {
    const { result } = renderHook(() => useThemeMode());

    act(() => result.current[1]());

    expect(result.current[0]).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });
});

describe("useThemeMode when storage is unavailable", () => {
  it("falls back to dark when reading the preference throws", () => {
    breakStorage("getItem");

    // The throw happens in the lazy initialiser, so mounting at all is half
    // the assertion: an unguarded read would reject before first paint.
    expect(() => renderHook(() => useThemeMode())).not.toThrow();
    expect(renderHook(() => useThemeMode()).result.current[0]).toBe("dark");
  });

  it("still applies the mode to the document when writing throws", () => {
    breakStorage("setItem");

    const { result } = renderHook(() => useThemeMode());

    expect(result.current[0]).toBe("dark");
    expect(root().classList.contains("dark")).toBe(true);
    expect(root().style.backgroundColor).toBe(hexToRgb(THEMES.dark.pageHex));
  });

  it("keeps the toggle working without persistence", () => {
    breakStorage("setItem");
    const { result } = renderHook(() => useThemeMode());

    act(() => result.current[1]());

    expect(result.current[0]).toBe("light");
    expect(root().style.colorScheme).toBe("light");
  });
});

describe("useThemeMode document side effects", () => {
  it("marks the root for dark mode and paints it the page token", () => {
    const { result } = renderHook(() => useThemeMode());

    expect(result.current[0]).toBe("dark");
    expect(root().classList.contains("dark")).toBe(true);
    expect(root().style.colorScheme).toBe("dark");
    expect(root().style.backgroundColor).toBe(hexToRgb(THEMES.dark.pageHex));
  });

  it("drops the dark marker and repaints on switching to light", () => {
    const { result } = renderHook(() => useThemeMode());

    act(() => result.current[1]());

    expect(root().classList.contains("dark")).toBe(false);
    expect(root().style.colorScheme).toBe("light");
    expect(root().style.backgroundColor).toBe(hexToRgb(THEMES.light.pageHex));
  });

  it("transitions the page colour over the shared theme budget", () => {
    renderHook(() => useThemeMode());

    expect(root().style.transition).toContain("500ms");
  });
});
