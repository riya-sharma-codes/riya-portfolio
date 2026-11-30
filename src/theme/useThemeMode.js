/**
 * Theme mode persistence.
 *
 * Storage is wrapped in try/catch at both ends because Safari private mode and
 * blocked third-party storage make `localStorage` throw on access, not just on
 * write — an unguarded read would take the whole page down (R23.3, R23.4).
 */
import { useEffect, useState } from "react";
import { THEMES } from "./themes";

export const THEME_KEY = "rs-portfolio-theme";

/**
 * @returns {[import("./themes").ThemeMode, () => void]} Active mode and a toggle
 */
export function useThemeMode() {
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      /* storage unavailable — theme simply won't persist */
    }
    const root = document.documentElement;
    root.classList.toggle("dark", mode === "dark");
    root.style.colorScheme = mode;
    root.style.backgroundColor = THEMES[mode].pageHex;
    root.style.transition = "background-color 500ms ease-in-out";
  }, [mode]);

  return [mode, () => setMode((m) => (m === "dark" ? "light" : "dark"))];
}
