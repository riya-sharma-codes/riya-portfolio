/**
 * Keyboard layer — the single owner of every global key press (R12.12, R15,
 * R17.4).
 *
 * Four requirements claim overlapping keys: the Command_Palette wants
 * `Cmd/Ctrl+K` everywhere (R14.1), text fields want single characters passed
 * through (R15.6), the Device_Preview wants the arrow keys while it holds focus
 * (R12.12), the Keyboard_Router wants the arrows / digits / `t` / `?` otherwise
 * (R15.1–R15.6), and Tour_Mode wants any key to exit it (R17.4). Resolving that
 * in scattered `onKeyDown` handlers invites subtle precedence bugs, so the
 * design (Decision 5) routes every key through one capture-phase `window`
 * listener with an explicit precedence ladder:
 *
 * | Rung | Condition                               | Handles |
 * |------|-----------------------------------------|---------|
 * | 0    | Always                                  | Append to the easter-egg ring buffer; never consumes |
 * | 1    | `Cmd/Ctrl+K`                            | Toggle Command_Palette — wins everywhere, even in text inputs |
 * | 2    | Target is a text field / passthrough    | Only Escape; every other key passes through (R15.6) |
 * | 3    | An overlay is open                      | Escape / Tab / Up / Down / Enter go to the top overlay |
 * | 4    | Tour_Mode is active                     | Tour controls act; any other key exits the tour, then falls through (R17.4) |
 * | 5    | Focus is within `[data-device-preview]` | Left / Right step screenshots (R12.12) |
 * | 6    | Otherwise                               | `→`/`j` next, `←`/`k` prev, digits by index, `t` theme, `?` sheet |
 *
 * The resolution is split into a pure `resolveKey(eventLike, context)` and a
 * thin `useKeyboardLayer` hook. `resolveKey` takes a plain description of the
 * key and the world (no DOM) and returns which rung claimed it plus the action
 * to run; this is what Property 17 (task 9.7) quantifies over without a DOM.
 * The hook installs the one capture-phase listener, builds the context from the
 * live event, calls `resolveKey`, runs the resolved action against the handlers
 * it was given, and — for any consuming rung — calls `preventDefault` and
 * `stopPropagation` so the first handling rung wins (Decision 5).
 */
import { useEffect, useRef } from "react";

/**
 * @typedef {Object} KeyEventLike
 * @property {string} key The `KeyboardEvent.key` value.
 * @property {boolean} [metaKey]
 * @property {boolean} [ctrlKey]
 * @property {boolean} [altKey]
 * @property {boolean} [shiftKey]
 * @property {boolean} [inTextField] Whether focus is in an `input`, `textarea`,
 *   `[contenteditable]` or `[data-keyboard-passthrough]` element.
 * @property {boolean} [inDevicePreview] Whether focus is within a
 *   `[data-device-preview]` element.
 *
 * @typedef {Object} KeyContext
 * @property {boolean} [overlayOpen] Whether any overlay is mounted.
 * @property {boolean} [tourActive] Whether Tour_Mode is running.
 *
 * @typedef {"buffer"|"palette"|"passthrough"|"overlay"|"tour"|"preview"|"router"} Rung
 *
 * @typedef {Object} KeyAction
 * @property {Rung} rung Which rung resolved the event.
 * @property {?string} action The named action to run, or `null` for a
 *   non-consuming / pass-through result.
 * @property {boolean} consumes Whether the event should be prevented and its
 *   propagation stopped (the first handling rung wins).
 */

/** Non-consuming pass-through: the key reaches the field / browser untouched. */
const PASS_THROUGH = Object.freeze({ rung: "buffer", action: null, consumes: false });

/** Keys the top overlay owns while an overlay is open (rung 3). */
const OVERLAY_KEYS = new Set(["Escape", "Tab", "ArrowUp", "ArrowDown", "Enter"]);

/**
 * Normalise `event.key` into a canonical token so the resolver matches on one
 * spelling. Letters fold to lower case (so `t`/`T` both toggle); everything
 * else is returned verbatim.
 *
 * @param {string} key
 * @returns {string}
 */
const normaliseKey = (key) => (key && key.length === 1 ? key.toLowerCase() : key);

/**
 * Whether the event is the Command_Palette toggle (`Cmd/Ctrl+K`). Checked
 * against the lower-cased key so a shifted `K` still matches.
 *
 * @param {KeyEventLike} e
 * @returns {boolean}
 */
const isPaletteToggle = (e) => Boolean(e.metaKey || e.ctrlKey) && normaliseKey(e.key) === "k";

/**
 * Resolve a key event against the precedence ladder — a pure function of the
 * event description and the world, with no DOM access, so it is exhaustively
 * testable (Property 17).
 *
 * @param {KeyEventLike} e Description of the key press and the focus context.
 * @param {KeyContext} [context] Open-overlay and tour state.
 * @returns {KeyAction} The resolving rung, its named action and whether it
 *   consumes the event.
 */
export function resolveKey(e, context = {}) {
  const { overlayOpen = false, tourActive = false } = context;
  const key = normaliseKey(e.key);

  // Rung 1 — Cmd/Ctrl+K wins everywhere, including inside text inputs.
  if (isPaletteToggle(e)) {
    return { rung: "palette", action: "togglePalette", consumes: true };
  }

  // Rung 2 — text field / passthrough: only Escape acts; everything else is a
  // genuine keystroke the field must receive (R15.6).
  if (e.inTextField) {
    if (e.key === "Escape") {
      return { rung: "passthrough", action: "escape", consumes: true };
    }
    return PASS_THROUGH;
  }

  // Rung 3 — an overlay is open: the top overlay owns its navigation keys.
  if (overlayOpen) {
    if (OVERLAY_KEYS.has(e.key)) {
      return { rung: "overlay", action: "overlay", consumes: true };
    }
    return PASS_THROUGH;
  }

  // Rung 4 — Tour_Mode: controls act; ANY other key exits the tour and then
  // falls through to the rungs below (R17.4). Pause/next/prev/exit map to the
  // keys the tour binds; everything else is an "exit then continue" signal.
  if (tourActive) {
    if (key === " " || key === "spacebar") {
      return { rung: "tour", action: "tourPause", consumes: true };
    }
    if (key === "escape") {
      return { rung: "tour", action: "tourExit", consumes: true };
    }
    // Any other key exits the tour, then we continue to evaluate rungs 5/6 so
    // the same press still drives selection.
    const fallThrough = resolveBelowTour(e, key);
    return { ...fallThrough, action: joinActions("tourExit", fallThrough.action), rung: "tour" };
  }

  return resolveBelowTour(e, key);
}

/**
 * Rungs 5 and 6 — evaluated both directly (no tour) and as the fall-through of
 * rung 4's "any other key exits the tour".
 *
 * @param {KeyEventLike} e
 * @param {string} key Normalised key token.
 * @returns {KeyAction}
 */
function resolveBelowTour(e, key) {
  // Rung 5 — focus within the Device_Preview: arrows step screenshots (R12.12).
  if (e.inDevicePreview) {
    if (e.key === "ArrowRight") return { rung: "preview", action: "shotNext", consumes: true };
    if (e.key === "ArrowLeft") return { rung: "preview", action: "shotPrev", consumes: true };
    return PASS_THROUGH;
  }

  // Rung 6 — the Keyboard_Router (R15.1–R15.6).
  if (e.key === "ArrowRight" || key === "j") return { rung: "router", action: "projectNext", consumes: true };
  if (e.key === "ArrowLeft" || key === "k") return { rung: "router", action: "projectPrev", consumes: true };
  if (key === "t" && !e.metaKey && !e.ctrlKey && !e.altKey) {
    return { rung: "router", action: "toggleTheme", consumes: true };
  }
  if (key === "?") return { rung: "router", action: "openShortcuts", consumes: true };
  if (/^[1-9]$/.test(e.key)) return { rung: "router", action: `byIndex:${e.key}`, consumes: true };

  return PASS_THROUGH;
}

/**
 * Compose the tour-exit side effect with the action the fall-through rung
 * resolved, e.g. `"tourExit"` + `"projectNext"` → `"tourExit+projectNext"`.
 *
 * @param {string} first
 * @param {?string} second
 * @returns {string}
 */
const joinActions = (first, second) => (second ? `${first}+${second}` : first);

/**
 * Describe the DOM focus context for `resolveKey`. Reads the event target and
 * the active element; tolerates a missing DOM so the hook is safe in tests.
 *
 * @param {KeyboardEvent} event
 * @returns {{ inTextField: boolean, inDevicePreview: boolean }}
 */
function describeFocus(event) {
  const target = /** @type {?Element} */ (event.target);
  const active = typeof document !== "undefined" ? document.activeElement : null;
  const el = target instanceof Element ? target : active instanceof Element ? active : null;

  if (!el) return { inTextField: false, inDevicePreview: false };

  const tag = el.tagName ? el.tagName.toLowerCase() : "";
  const inTextField =
    tag === "input" ||
    tag === "textarea" ||
    el.isContentEditable === true ||
    Boolean(el.closest("[contenteditable='true'], [data-keyboard-passthrough]"));

  const inDevicePreview = Boolean(el.closest("[data-device-preview]"));

  return { inTextField, inDevicePreview };
}

/**
 * @typedef {Object} KeyboardHandlers
 * @property {() => void} [togglePalette] Rung 1 — toggle the Command_Palette.
 * @property {() => void} [onEscape] Rung 2/3 — Escape while in a field / overlay.
 * @property {(e: KeyboardEvent) => void} [onOverlayKey] Rung 3 — overlay nav key.
 * @property {() => void} [projectNext] Rung 6 — next project.
 * @property {() => void} [projectPrev] Rung 6 — previous project.
 * @property {(oneBasedIndex: number) => void} [byIndex] Rung 6 — select by digit.
 * @property {() => void} [toggleTheme] Rung 6 — toggle theme.
 * @property {() => void} [openShortcuts] Rung 6 — open the Shortcut_Sheet.
 * @property {() => void} [shotNext] Rung 5 — next screenshot.
 * @property {() => void} [shotPrev] Rung 5 — previous screenshot.
 * @property {() => void} [tourPause] Rung 4 — pause the tour.
 * @property {() => void} [tourExit] Rung 4 — exit the tour.
 * @property {(key: string) => void} [onBuffer] Rung 0 — observe every key.
 *
 * @typedef {Object} KeyboardLayerOptions
 * @property {() => boolean} [isOverlayOpen] Whether an overlay is mounted.
 * @property {() => boolean} [isTourActive] Whether Tour_Mode is active.
 */

/**
 * Run a resolved {@link KeyAction} against the supplied handlers. Each named
 * action maps to at most one handler; absent handlers simply no-op, so callers
 * that have not wired a surface yet (e.g. the tour before task 17) pass nothing
 * and the rung resolves harmlessly.
 *
 * @param {KeyAction} resolved
 * @param {KeyboardHandlers} handlers
 * @param {KeyboardEvent} event
 * @returns {void}
 */
function runAction(resolved, handlers, event) {
  if (!resolved.action) return;
  for (const name of resolved.action.split("+")) {
    if (name.startsWith("byIndex:")) {
      handlers.byIndex?.(Number(name.slice("byIndex:".length)));
      continue;
    }
    switch (name) {
      case "togglePalette":
        handlers.togglePalette?.();
        break;
      case "escape":
        handlers.onEscape?.();
        break;
      case "overlay":
        handlers.onOverlayKey?.(event);
        break;
      case "tourPause":
        handlers.tourPause?.();
        break;
      case "tourExit":
        handlers.tourExit?.();
        break;
      case "shotNext":
        handlers.shotNext?.();
        break;
      case "shotPrev":
        handlers.shotPrev?.();
        break;
      case "projectNext":
        handlers.projectNext?.();
        break;
      case "projectPrev":
        handlers.projectPrev?.();
        break;
      case "toggleTheme":
        handlers.toggleTheme?.();
        break;
      case "openShortcuts":
        handlers.openShortcuts?.();
        break;
      default:
        break;
    }
  }
}

/**
 * Install the single capture-phase `window` keydown listener. The latest
 * handlers and world-state getters are read through a ref so the listener is
 * attached once and never re-bound on every render, which keeps the capture
 * ordering stable.
 *
 * @param {KeyboardHandlers & KeyboardLayerOptions} handlers The named actions
 *   plus `isOverlayOpen`/`isTourActive` getters for the context.
 * @returns {void}
 */
export function useKeyboardLayer(handlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      const current = ref.current;

      // Rung 0 — the easter-egg buffer observes every key and never consumes.
      current.onBuffer?.(event.key);

      const { inTextField, inDevicePreview } = describeFocus(event);
      const resolved = resolveKey(
        { ...event, key: event.key, inTextField, inDevicePreview },
        {
          overlayOpen: current.isOverlayOpen?.() ?? false,
          tourActive: current.isTourActive?.() ?? false,
        }
      );

      if (!resolved.consumes) return;
      event.preventDefault();
      event.stopPropagation();
      runAction(resolved, current, event);
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);
}
