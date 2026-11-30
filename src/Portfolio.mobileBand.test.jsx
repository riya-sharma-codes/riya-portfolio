import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { motionValue } from "framer-motion";

import {
  useBandExpanded,
  MOBILE_BAND_COLLAPSE_MS,
} from "./Portfolio.jsx";

/**
 * A real framer-motion MotionValue, with `getVelocity` stubbed so the test can
 * drive the velocity gate deterministically. `nudge` calls `.set()`, which emits
 * the "change" event that `useMotionValueEvent` inside the hook listens for.
 *
 * @param {number} velocity - Value returned by getVelocity() during a nudge.
 */
function makeProgress(velocity) {
  const mv = motionValue(0);
  mv.getVelocity = () => velocity;
  return {
    mv,
    nudge: (value) => mv.set(value),
    setVelocity: (v) => {
      mv.getVelocity = () => v;
    },
  };
}

// Velocity comfortably above CLIMBER.minVelocity (0.004) so the gate opens.
const MOVING = 0.5;
// Below the gate — treated as "still", must not expand.
const STILL = 0.001;

describe("useBandExpanded — mobile climber band (R11.1, R11.2, R11.4)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("starts collapsed", () => {
    const { mv } = makeProgress(MOVING);
    const { result } = renderHook(() => useBandExpanded(mv, true));
    expect(result.current).toBe(false);
  });

  it("expands while scrolling and collapses 600ms after the last movement", () => {
    const progress = makeProgress(MOVING);
    const { result } = renderHook(() => useBandExpanded(progress.mv, true));

    act(() => progress.nudge(0.2));
    expect(result.current).toBe(true);

    // Just before the cooldown elapses it is still expanded (R11.2).
    act(() => vi.advanceTimersByTime(MOBILE_BAND_COLLAPSE_MS - 1));
    expect(result.current).toBe(true);

    // At the cooldown boundary it collapses back to the idle bar (R11.1).
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(false);
  });

  it("restarts the cooldown on each movement, keeping the band open while scrolling", () => {
    const progress = makeProgress(MOVING);
    const { result } = renderHook(() => useBandExpanded(progress.mv, true));

    act(() => progress.nudge(0.1));
    act(() => vi.advanceTimersByTime(MOBILE_BAND_COLLAPSE_MS - 100));
    expect(result.current).toBe(true);

    // A fresh movement before the timer fires resets the 600ms window.
    act(() => progress.nudge(0.2));
    act(() => vi.advanceTimersByTime(MOBILE_BAND_COLLAPSE_MS - 100));
    expect(result.current).toBe(true);

    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe(false);
  });

  it("ignores movement below the velocity gate (page effectively still)", () => {
    const progress = makeProgress(STILL);
    const { result } = renderHook(() => useBandExpanded(progress.mv, true));

    act(() => progress.nudge(0.3));
    expect(result.current).toBe(false);
  });

  it("stays collapsed throughout when disabled for reduced motion (R11.4)", () => {
    const progress = makeProgress(MOVING);
    const { result } = renderHook(() => useBandExpanded(progress.mv, false));

    act(() => progress.nudge(0.4));
    expect(result.current).toBe(false);

    act(() => vi.advanceTimersByTime(MOBILE_BAND_COLLAPSE_MS * 2));
    expect(result.current).toBe(false);
  });

  it("collapses immediately when reduced motion turns on mid-scroll", () => {
    const progress = makeProgress(MOVING);
    const { result, rerender } = renderHook(
      ({ enabled }) => useBandExpanded(progress.mv, enabled),
      { initialProps: { enabled: true } },
    );

    act(() => progress.nudge(0.2));
    expect(result.current).toBe(true);

    // Flip to reduced motion — the band must drop back to the idle bar at once.
    act(() => rerender({ enabled: false }));
    expect(result.current).toBe(false);
  });
});
