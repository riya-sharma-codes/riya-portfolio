/**
 * Overlay stack — the one place the dialog contract lives (R22.4, R22.5).
 *
 * Every modal surface in the portfolio (Command_Palette, Shortcut_Sheet,
 * Lightbox, and terminal mode if it is ever flagged on) is a dialog that must
 * behave identically: while it is open the page behind it is hidden from
 * assistive technology and inert to the pointer, the top-most surface owns
 * Escape / the Tab trap / arrow handling, and closing it returns focus to the
 * control that opened it. Implementing that four times invites four subtly
 * different bugs, so it is implemented once here and every surface opts in.
 *
 * The model is deliberately tiny: a stack of `{ id, restoreTo }` descriptors.
 * `push` adds a descriptor and captures the element that should regain focus on
 * close (defaulting to `document.activeElement`); `pop`/`close` removes one and
 * restores focus to its `restoreTo`. Only the entry on top of the stack is
 * "active" — the design's precedence ladder (`useKeyboardLayer`, task 9.4)
 * reads `top` to decide who owns Escape, the focus trap and arrow keys, so a
 * palette opened over a lightbox takes the keyboard without either surface
 * knowing about the other.
 *
 * The side effect that must never drift between surfaces is the treatment of
 * the page shell: while *any* overlay is mounted, `#main` carries
 * `aria-hidden="true"` and the `inert` attribute, and both are removed the
 * instant the stack empties. That is driven from a single effect keyed on stack
 * depth so it cannot get out of step with the descriptor list. The shell is
 * located by id (`#main`) with a configurable fallback, and a missing shell is
 * tolerated rather than thrown on, so the hook is safe to exercise in isolation
 * (tests, Storybook) where no page shell exists.
 *
 * This module provides the reusable plumbing only. Wiring the concrete surfaces
 * into it is tasks 10.x/11.x; they will call `push`/`close` and render their own
 * dialog markup inside the `OverlaySlot` host.
 */
import {
  Component,
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/**
 * @typedef {Object} OverlayEntry
 * @property {string} id Stable identifier for the surface (e.g. `"command-palette"`).
 * @property {?HTMLElement} restoreTo Element to focus when this entry closes.
 *   Captured at `push` time; defaults to the active element at that moment.
 *
 * @typedef {Object} OverlayStack
 * @property {ReadonlyArray<OverlayEntry>} stack The live stack, bottom-to-top.
 * @property {?OverlayEntry} top The active entry — owner of Escape, the Tab trap
 *   and arrow handling — or `null` when nothing is open.
 * @property {boolean} isOpen Whether any overlay is mounted.
 * @property {(id: string, opts?: { restoreTo?: ?HTMLElement }) => void} push
 *   Open an overlay. Re-pushing an already-open id is a no-op so a double
 *   trigger cannot stack the same surface twice or clobber its `restoreTo`.
 * @property {(id?: string) => void} close Close an overlay and restore its
 *   focus. With no id, closes the top entry; with an id, closes that entry
 *   wherever it sits. A no-op for an unknown id.
 * @property {(id: string) => boolean} isTop Whether `id` is the active entry.
 */

/** The element the page shell renders with `id="main"` (R15.9, R22.4). */
const DEFAULT_SHELL_SELECTOR = "#main";

const OverlayContext = createContext(/** @type {?OverlayStack} */ (null));

/**
 * Resolve the page-shell element to mark inert. Tolerates a missing shell so
 * the hook is usable where no shell is mounted.
 *
 * @param {string} selector
 * @returns {?HTMLElement}
 */
function findShell(selector) {
  if (typeof document === "undefined") return null;
  return /** @type {?HTMLElement} */ (document.querySelector(selector));
}

/**
 * Mark or unmark the page shell as hidden-and-inert. Kept as a single helper so
 * the two attributes are always set and cleared together (R22.4).
 *
 * @param {?HTMLElement} shell
 * @param {boolean} hidden
 * @returns {void}
 */
function setShellHidden(shell, hidden) {
  if (!shell) return;
  if (hidden) {
    shell.setAttribute("aria-hidden", "true");
    shell.setAttribute("inert", "");
  } else {
    shell.removeAttribute("aria-hidden");
    shell.removeAttribute("inert");
  }
}

/**
 * Move focus to `el` if it is still connected and focusable. Silent when the
 * opener has since left the DOM (e.g. the control was in a now-unmounted
 * overlay) so focus restoration can never throw.
 *
 * @param {?HTMLElement} el
 * @returns {void}
 */
function restoreFocus(el) {
  if (el && typeof el.focus === "function" && el.isConnected) {
    el.focus();
  }
}

/**
 * Provider that owns the overlay stack. Mount once in the page shell, above
 * every surface that can open a dialog.
 *
 * @param {{ children: import("react").ReactNode, shellSelector?: string }} props
 *   `shellSelector` overrides the element marked inert (default `#main`).
 * @returns {import("react").ReactElement}
 */
export function OverlayProvider({ children, shellSelector = DEFAULT_SHELL_SELECTOR }) {
  const [stack, setStack] = useState(/** @type {OverlayEntry[]} */ ([]));

  // Latest selector without re-running the inert effect when only the selector
  // identity changes between renders.
  const selectorRef = useRef(shellSelector);
  selectorRef.current = shellSelector;

  const push = useCallback((id, opts) => {
    setStack((current) => {
      if (current.some((entry) => entry.id === id)) return current; // already open
      const restoreTo =
        opts && "restoreTo" in opts
          ? opts.restoreTo ?? null
          : /** @type {?HTMLElement} */ (
              typeof document !== "undefined" ? document.activeElement : null
            );
      return [...current, { id, restoreTo }];
    });
  }, []);

  const close = useCallback((id) => {
    setStack((current) => {
      if (current.length === 0) return current;
      const index =
        id === undefined
          ? current.length - 1
          : current.findIndex((entry) => entry.id === id);
      if (index === -1) return current; // unknown id — leave the stack intact

      const [removed] = current.slice(index, index + 1);
      const next = [...current.slice(0, index), ...current.slice(index + 1)];
      // Restore after React has applied the unmount so the opener is not
      // fighting the overlay for focus on the same tick.
      queueMicrotask(() => restoreFocus(removed.restoreTo));
      return next;
    });
  }, []);

  const isTop = useCallback(
    (id) => stack.length > 0 && stack[stack.length - 1].id === id,
    [stack]
  );

  // Hide + inert the shell whenever the stack is non-empty; restore it the
  // moment it empties. Keyed on depth so it can never drift from the list.
  const depth = stack.length;
  useEffect(() => {
    const shell = findShell(selectorRef.current);
    setShellHidden(shell, depth > 0);
    return () => setShellHidden(shell, false);
  }, [depth]);

  const value = useMemo(
    () => ({
      stack,
      top: stack.length > 0 ? stack[stack.length - 1] : null,
      isOpen: stack.length > 0,
      push,
      close,
      isTop,
    }),
    [stack, push, close, isTop]
  );

  return createElement(OverlayContext.Provider, { value }, children);
}

/**
 * Access the overlay stack. Must be called under an `OverlayProvider`.
 *
 * @returns {OverlayStack}
 */
export function useOverlayStack() {
  const ctx = useContext(OverlayContext);
  if (!ctx) {
    throw new Error("useOverlayStack must be used within an OverlayProvider");
  }
  return ctx;
}

/**
 * Error boundary for the overlay slot. A surface that throws while rendering
 * would otherwise take the whole page down behind its own hidden/inert shell,
 * trapping the visitor on a dead screen. Instead this catches the throw,
 * asks the stack to close the offending overlay (which clears the shell state
 * and restores focus through the normal path), and renders nothing.
 *
 * It is a class because only class components can be error boundaries. It reads
 * the stack through context rather than props so it can close the top overlay
 * without the host threading callbacks down.
 *
 * @extends {Component<{ children: import("react").ReactNode }, { error: ?Error }>}
 */
export class OverlayBoundary extends Component {
  /** @param {{ children: import("react").ReactNode }} props */
  constructor(props) {
    super(props);
    /** @type {{ error: ?Error }} */
    this.state = { error: null };
  }

  /**
   * @param {Error} error
   * @returns {{ error: Error }}
   */
  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidMount() {
    this.recover();
  }

  componentDidUpdate() {
    this.recover();
  }

  /**
   * When a child has thrown, unmount the top overlay through the stack so the
   * shell is un-hidden and focus is restored by the same path a normal close
   * takes, then clear the caught error so the boundary renders its children
   * again (now without the throwing surface).
   *
   * @returns {void}
   */
  recover() {
    if (!this.state.error) return;
    const ctx = /** @type {?OverlayStack} */ (this.context);
    if (ctx && ctx.top) ctx.close(ctx.top.id);
    this.setState({ error: null });
  }

  render() {
    if (this.state.error) return null;
    return this.props.children;
  }
}

OverlayBoundary.contextType = OverlayContext;

/**
 * Host for overlay markup. Place once in the shell; surfaces (tasks 10.x/11.x)
 * render their dialogs as children and register themselves with `push`/`close`.
 * Wrapping the children in `OverlayBoundary` means a single surface throwing is
 * contained and recovered rather than blanking the page behind an inert shell.
 *
 * @param {{ children?: import("react").ReactNode }} props
 * @returns {import("react").ReactElement}
 */
export function OverlaySlot({ children }) {
  return createElement(OverlayBoundary, null, children);
}
