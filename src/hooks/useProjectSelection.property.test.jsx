import { describe, it, expect, vi } from "vitest";
import fc from "fast-check";
import { act, renderHook } from "@testing-library/react";
import { PROJECTS } from "../data/projects.js";

// Selection fires analytics on change; silence the transport so the properties
// exercise pure selection maths without a network.
vi.mock("../lib/analytics.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, track: vi.fn() };
});

const { useProjectSelection } = await import("./useProjectSelection.js");

const N = PROJECTS.length;

describe("useProjectSelection (properties)", () => {
  it("byIndex is the inverse of position for every valid 1-based index", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: N }), (oneBased) => {
        const { result, unmount } = renderHook(() => useProjectSelection());
        act(() => result.current.byIndex(oneBased));
        expect(result.current.activeId).toBe(PROJECTS[oneBased - 1].id);
        unmount();
      })
    );
  });

  it("step lands on the correctly wrapped index for any delta from any start", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: N }),
        fc.integer({ min: -50, max: 50 }),
        (startOneBased, delta) => {
          const { result, unmount } = renderHook(() => useProjectSelection());
          act(() => result.current.byIndex(startOneBased));
          act(() => result.current.step(delta));

          const start = startOneBased - 1;
          const expected = (((start + delta) % N) + N) % N;
          expect(result.current.activeId).toBe(PROJECTS[expected].id);
          unmount();
        }
      )
    );
  });

  it("select never changes the active id for an id outside the known set", () => {
    const knownIds = new Set(PROJECTS.map((p) => p.id));
    fc.assert(
      fc.property(fc.string(), (candidate) => {
        fc.pre(!knownIds.has(candidate));
        const { result, unmount } = renderHook(() => useProjectSelection());
        act(() => result.current.select(candidate));
        expect(result.current.activeId).toBe(PROJECTS[0].id);
        unmount();
      })
    );
  });
});
