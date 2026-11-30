/**
 * Runtime media-query flags.
 *
 * A single hook that reports the three environment signals the interactive
 * layer branches on: whether the user has asked for reduced motion, whether the
 * primary pointer is fine (mouse/trackpad vs. touch), and whether the viewport
 * is below the Tailwind `lg` breakpoint. The `MotionConfig reducedMotion="user"`
 * wrapper in `Portfolio.jsx` still does the heavy lifting for Framer animations
 * (R22.1); this hook exposes the same signals to imperative code that cannot
 * read `MotionConfig`, such as the tilt/parallax layer gated on
 * `pointerFine && !prefersReducedMotion`.
 *
 * Each flag subscribes to its `MediaQueryList` and unsubscribes on unmount, so
 * a user toggling an OS setting or rotating a device updates the UI live. The
 * whole thing degrades to sensible defaults when `matchMedia` is unavailable
 * (older engines, SSR/prerender) rather than throwing.
 */
import { useEffect, useState } from "react";

/**
 * Viewport just below the Tailwind `lg` breakpoint of 1024px. Expressed in
 * `max-width` so it matches while the viewport is a Mobile_Viewport.
 */
const MOBILE_QUERY = "(max-width: 1023.98px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const POINTER_FINE_QUERY = "(pointer: fine)";

/**
 * @param {string} query - A media query string.
 * @param {boolean} fallback - Value to use when `matchMedia` is unavailable.
 * @returns {boolean} The current match state, kept in sync with the environment.
 */
function useMediaQuery(query, fallback) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return fallback;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;

    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);

    // Re-read on mount so a change between the lazy initialiser and the effect
    // (or a fallback-seeded first render) is not missed.
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

/**
 * @typedef {object} MediaFlags
 * @property {boolean} prefersReducedMotion - User requested reduced motion.
 * @property {boolean} pointerFine - Primary pointer is fine (mouse/trackpad).
 * @property {boolean} isMobileViewport - Viewport is below the `lg` breakpoint.
 */

/**
 * @returns {MediaFlags} The current environment flags, updated live.
 */
export function useMediaFlags() {
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY, false);
  const pointerFine = useMediaQuery(POINTER_FINE_QUERY, true);
  const isMobileViewport = useMediaQuery(MOBILE_QUERY, false);

  return { prefersReducedMotion, pointerFine, isMobileViewport };
}
