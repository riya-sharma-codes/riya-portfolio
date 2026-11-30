import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import { PROJECTS } from "../data/projects.js";
import { EVENTS } from "../lib/analytics.js";

// The hook fires a `project_select` beacon on every real change. Mock the
// transport so the call is observable without a network (and without jsdom's
// missing `sendBeacon`).
vi.mock("../lib/analytics.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, track: vi.fn() };
});

const { track } = await import("../lib/analytics.js");
const { useProjectSelection } = await import("./useProjectSelection.js");

beforeEach(() => {
  track.mockClear();
});

describe("useProjectSelection", () => {
  it("defaults to the first project", () => {
    const { result } = renderHook(() => useProjectSelection());
    expect(result.current.activeId).toBe(PROJECTS[0].id);
    expect(result.current.activeProject).toBe(PROJECTS[0]);
  });

  it("select(id) changes the active project and tracks it", () => {
    const { result } = renderHook(() => useProjectSelection());
    const target = PROJECTS[1];

    act(() => result.current.select(target.id));

    expect(result.current.activeId).toBe(target.id);
    expect(result.current.activeProject).toBe(target);
    expect(track).toHaveBeenCalledWith(EVENTS.projectSelect, { id: target.id });
  });

  it("ignores an unknown id and keeps the current selection", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.select("does-not-exist"));

    expect(result.current.activeId).toBe(PROJECTS[0].id);
    expect(track).not.toHaveBeenCalled();
  });

  it("does not announce or track a no-op re-selection of the active id", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.select(PROJECTS[0].id));

    expect(track).not.toHaveBeenCalled();
  });

  it("accepts the { commit } option without changing behaviour (reserved for task 13.1)", () => {
    const { result } = renderHook(() => useProjectSelection());
    const target = PROJECTS[2];

    act(() => result.current.select(target.id, { commit: true }));

    expect(result.current.activeId).toBe(target.id);
  });

  it("step(+1) moves to the next project", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.step(1));

    expect(result.current.activeId).toBe(PROJECTS[1].id);
  });

  it("step wraps past the last project back to the first", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.step(-1));

    expect(result.current.activeId).toBe(PROJECTS[PROJECTS.length - 1].id);
  });

  it("byIndex selects a 1-based position", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.byIndex(3));

    expect(result.current.activeId).toBe(PROJECTS[2].id);
  });

  it("byIndex ignores an out-of-range position", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.byIndex(PROJECTS.length + 1));

    expect(result.current.activeId).toBe(PROJECTS[0].id);
  });

  it("takeControl latches userTookControl on for the session", () => {
    const { result } = renderHook(() => useProjectSelection());
    expect(result.current.userTookControl).toBe(false);

    act(() => result.current.takeControl());

    expect(result.current.userTookControl).toBe(true);
  });

  it("LiveRegion is a shared polite region that announces the current selection", () => {
    const { result } = renderHook(() => useProjectSelection());

    act(() => result.current.select(PROJECTS[1].id));

    const { getByTestId } = render(<result.current.LiveRegion />);
    const region = getByTestId("selection-live-region");

    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent(PROJECTS[1].title);
    expect(region).toHaveTextContent(`2 of ${PROJECTS.length}`);
  });
});
