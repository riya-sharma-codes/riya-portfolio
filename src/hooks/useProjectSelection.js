/**
 * Project selection — the single source of truth for which Project_Record is
 * active (R7.1, R16.1, R22.6).
 *
 * Everything that can change the active project goes through `select`, so the
 * three side effects that must accompany a change happen in exactly one place:
 * a polite screen-reader announcement (R22.6), a `project_select` analytics
 * event (R7.1), and — layered on later by the URL/history task (13.1) — a
 * `pushState`/`replaceState` chosen by the caller's `commit` intent (R16.1).
 *
 * `select(id, { commit })` carries that intent today even though the history
 * wiring is not here yet: `commit: false` marks a soft, hover/scroll-driven
 * selection that task 13.1 will map to `replaceState`, and `commit: true` marks
 * a deliberate activation (click, palette, keyboard, tour) that maps to
 * `pushState`. Encoding it now means 13.1 adds behaviour without touching a
 * single call site.
 *
 * The session-scoped `userTookControl` flag lives here rather than in the
 * carousel because it must survive project switches (R13.1): once the visitor
 * drives the preview by hand, auto-advance stays off for the rest of the
 * session no matter how many projects they move through. Task 12 reads it.
 *
 * The announcement is driven through a `LiveRegion` element the hook owns and
 * the page renders once. Keeping the region here — not in a component that
 * selection happens to pass through — guarantees a single polite region shared
 * by every selection path (matrix hover, deck swipe, palette, keyboard).
 */
import { createElement, useCallback, useMemo, useRef, useState } from "react";
import { PROJECTS } from "../data/projects.js";
import { EVENTS, track } from "../lib/analytics.js";

/**
 * @typedef {import("../data/projects.js").Project} Project
 *
 * @typedef {Object} SelectOptions
 * @property {boolean} [commit] Deliberate activation (`true`) vs. soft preview
 *   (`false`). Reserved for the URL/history layer (task 13.1); defaults to
 *   `false` so hover-driven selection never floods history.
 *
 * @typedef {Object} ProjectSelection
 * @property {string} activeId The identifier of the active Project_Record.
 * @property {Project} activeProject The active Project_Record itself.
 * @property {(id: string, opts?: SelectOptions) => void} select Set the active
 *   project by id. No-ops for an unknown id so a bad deep link or stale control
 *   cannot blank the preview.
 * @property {(delta: number) => void} step Move `delta` records from the
 *   current one, wrapping at both ends. A deliberate activation (`commit`).
 * @property {(oneBasedIndex: number) => void} byIndex Select the record at a
 *   1-based position (the digit-key and palette contract). A deliberate
 *   activation (`commit`).
 * @property {boolean} userTookControl Whether the visitor has driven the
 *   preview by hand this session (R13.1). Consumed by the carousel (task 12).
 * @property {() => void} takeControl Latch `userTookControl` on. Idempotent.
 * @property {() => import("react").ReactElement} LiveRegion The shared polite
 *   live region (R22.6). Render once, anywhere in the tree.
 */

/** First record is the default selection, matching the former bare `useState`. */
const DEFAULT_ID = PROJECTS[0].id;

/**
 * @param {string} id
 * @returns {?Project} The record for `id`, or `null` when none matches.
 */
const findProject = (id) => PROJECTS.find((project) => project.id === id) ?? null;

/**
 * Phrasing for the polite announcement. Names the project and its place in the
 * list so a screen-reader user hears the same "where am I" cue the sighted
 * position indicator gives (R8.5, R22.6).
 *
 * @param {Project} project
 * @param {number} index Zero-based position in `PROJECTS`.
 * @returns {string}
 */
const announcementFor = (project, index) =>
  `${project.title}, project ${index + 1} of ${PROJECTS.length}`;

/**
 * @returns {ProjectSelection}
 */
export function useProjectSelection() {
  const [activeId, setActiveId] = useState(DEFAULT_ID);
  const [message, setMessage] = useState("");
  const [userTookControl, setUserTookControl] = useState(false);

  const activeProject = useMemo(() => findProject(activeId) ?? PROJECTS[0], [activeId]);

  // The lazy initialiser already seeded the active id, so the first `select`
  // for the same id (a boot-time no-op) should not announce. Only a real change
  // speaks.
  const lastAnnouncedRef = useRef(activeId);

  const select = useCallback((id, _opts) => {
    const index = PROJECTS.findIndex((project) => project.id === id);
    if (index === -1) return; // unknown id — leave the current selection intact

    setActiveId(id);

    // `commit` (from `_opts`) is intentionally not acted on yet: the
    // pushState/replaceState layer arrives in task 13.1 and will read it here
    // without changing this signature or any call site.

    if (lastAnnouncedRef.current !== id) {
      lastAnnouncedRef.current = id;
      setMessage(announcementFor(PROJECTS[index], index));
      track(EVENTS.projectSelect, { id });
    }
  }, []);

  const step = useCallback(
    (delta) => {
      const current = PROJECTS.findIndex((project) => project.id === lastAnnouncedRef.current);
      const from = current === -1 ? 0 : current;
      const n = PROJECTS.length;
      const next = (((from + delta) % n) + n) % n;
      select(PROJECTS[next].id, { commit: true });
    },
    [select]
  );

  const byIndex = useCallback(
    (oneBasedIndex) => {
      const target = PROJECTS[oneBasedIndex - 1];
      if (target) select(target.id, { commit: true });
    },
    [select]
  );

  const takeControl = useCallback(() => setUserTookControl(true), []);

  const LiveRegion = useCallback(
    () =>
      createElement(
        "div",
        {
          "aria-live": "polite",
          "aria-atomic": "true",
          role: "status",
          className: "sr-only",
          "data-testid": "selection-live-region",
        },
        message
      ),
    [message]
  );

  return { activeId, activeProject, select, step, byIndex, userTookControl, takeControl, LiveRegion };
}
