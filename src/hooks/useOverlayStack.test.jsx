import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import {
  OverlayProvider,
  OverlaySlot,
  useOverlayStack,
} from "./useOverlayStack.js";

/**
 * Render the hook inside a provider that marks a real `#main` element. Returns
 * both the hook result and the shell so assertions can read its attributes.
 */
function renderStack() {
  const main = document.createElement("main");
  main.id = "main";
  document.body.appendChild(main);

  const wrapper = ({ children }) => <OverlayProvider>{children}</OverlayProvider>;
  const hook = renderHook(() => useOverlayStack(), { wrapper });
  return { ...hook, main };
}

/** Let the `queueMicrotask` focus restoration flush. */
const flushMicrotasks = () => act(async () => { await Promise.resolve(); });

afterEach(() => {
  document.querySelectorAll("#main").forEach((el) => el.remove());
});

describe("useOverlayStack", () => {
  it("throws when used without a provider", () => {
    expect(() => renderHook(() => useOverlayStack())).toThrow(/OverlayProvider/);
  });

  it("starts empty and closed", () => {
    const { result } = renderStack();
    expect(result.current.stack).toHaveLength(0);
    expect(result.current.top).toBeNull();
    expect(result.current.isOpen).toBe(false);
  });

  it("push adds an entry and the top entry owns the stack", () => {
    const { result } = renderStack();

    act(() => result.current.push("command-palette"));

    expect(result.current.isOpen).toBe(true);
    expect(result.current.top.id).toBe("command-palette");
    expect(result.current.isTop("command-palette")).toBe(true);
  });

  it("the most recently pushed overlay is the top (owns Escape/Tab/arrows)", () => {
    const { result } = renderStack();

    act(() => result.current.push("lightbox"));
    act(() => result.current.push("command-palette"));

    expect(result.current.stack.map((e) => e.id)).toEqual(["lightbox", "command-palette"]);
    expect(result.current.top.id).toBe("command-palette");
    expect(result.current.isTop("lightbox")).toBe(false);
  });

  it("re-pushing an open id is a no-op", () => {
    const { result } = renderStack();

    act(() => result.current.push("shortcut-sheet"));
    act(() => result.current.push("shortcut-sheet"));

    expect(result.current.stack).toHaveLength(1);
  });

  it("marks #main aria-hidden + inert while open and clears both when empty", () => {
    const { result, main } = renderStack();

    expect(main.hasAttribute("inert")).toBe(false);
    expect(main.hasAttribute("aria-hidden")).toBe(false);

    act(() => result.current.push("command-palette"));

    expect(main.getAttribute("aria-hidden")).toBe("true");
    expect(main.hasAttribute("inert")).toBe(true);

    act(() => result.current.close());

    expect(main.hasAttribute("aria-hidden")).toBe(false);
    expect(main.hasAttribute("inert")).toBe(false);
  });

  it("keeps #main inert until the last overlay closes", () => {
    const { result, main } = renderStack();

    act(() => result.current.push("lightbox"));
    act(() => result.current.push("command-palette"));
    act(() => result.current.close("command-palette"));

    expect(main.hasAttribute("inert")).toBe(true); // lightbox still open

    act(() => result.current.close("lightbox"));

    expect(main.hasAttribute("inert")).toBe(false);
  });

  it("close(id) removes a specific entry wherever it sits", () => {
    const { result } = renderStack();

    act(() => result.current.push("a"));
    act(() => result.current.push("b"));
    act(() => result.current.close("a"));

    expect(result.current.stack.map((e) => e.id)).toEqual(["b"]);
    expect(result.current.top.id).toBe("b");
  });

  it("close with no id closes the top entry", () => {
    const { result } = renderStack();

    act(() => result.current.push("a"));
    act(() => result.current.push("b"));
    act(() => result.current.close());

    expect(result.current.stack.map((e) => e.id)).toEqual(["a"]);
  });

  it("close is a no-op for an unknown id", () => {
    const { result } = renderStack();

    act(() => result.current.push("a"));
    act(() => result.current.close("missing"));

    expect(result.current.stack.map((e) => e.id)).toEqual(["a"]);
  });

  it("restores focus to the opener on close", async () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    expect(document.activeElement).toBe(opener);

    const { result } = renderStack();

    act(() => result.current.push("command-palette"));
    act(() => result.current.close());
    await flushMicrotasks();

    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("restores focus to an explicit restoreTo element", async () => {
    const target = document.createElement("button");
    document.body.appendChild(target);

    const { result } = renderStack();

    act(() => result.current.push("lightbox", { restoreTo: target }));
    act(() => result.current.close());
    await flushMicrotasks();

    expect(document.activeElement).toBe(target);
    target.remove();
  });

  it("tolerates a missing #main shell", () => {
    document.querySelectorAll("#main").forEach((el) => el.remove());
    const wrapper = ({ children }) => <OverlayProvider>{children}</OverlayProvider>;
    const { result } = renderHook(() => useOverlayStack(), { wrapper });

    expect(() => act(() => result.current.push("a"))).not.toThrow();
    expect(result.current.isOpen).toBe(true);
  });
});

describe("OverlaySlot error boundary", () => {
  beforeEach(() => {
    // The boundary logs the caught render error; keep the test output clean.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function Thrower() {
    throw new Error("overlay blew up");
  }

  it("unmounts a throwing overlay and clears the inert shell", async () => {
    const main = document.createElement("main");
    main.id = "main";
    document.body.appendChild(main);

    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();

    function Harness() {
      const { push, isOpen } = useOverlayStack();
      return (
        <>
          <button type="button" onClick={() => push("boom")}>open</button>
          <OverlaySlot>{isOpen ? <Thrower /> : null}</OverlaySlot>
        </>
      );
    }

    const { getByText } = render(
      <OverlayProvider>
        <Harness />
      </OverlayProvider>
    );

    await act(async () => {
      getByText("open").click();
      await Promise.resolve();
    });

    // The throwing surface is gone, the shell is restored, and focus is back on
    // the opener — the page is usable rather than trapped behind an inert shell.
    expect(main.hasAttribute("inert")).toBe(false);
    expect(main.hasAttribute("aria-hidden")).toBe(false);
    expect(document.activeElement).toBe(opener);

    opener.remove();
    main.remove();
  });
});
