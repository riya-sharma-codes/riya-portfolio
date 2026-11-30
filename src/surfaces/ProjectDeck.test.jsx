import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, fireEvent, within } from "@testing-library/react";

import { ProjectDeck } from "./ProjectDeck";
import Portfolio from "../Portfolio";
import { PROJECTS } from "../data/projects";
import { THEMES, ThemeContext } from "../theme/themes";

// The deck is the mobile presentation of the Project_Records: selection follows
// the native scroll through one IntersectionObserver, and the dot and step
// controls give a swipe-free path to every project (R8.1, R8.5, R8.6). jsdom has
// no layout engine and no real breakpoints, so the observer is mocked, the
// ResizeObserver the device frame relies on is stubbed, and the breakpoint gates
// are asserted as classes rather than measured.

/* ── IntersectionObserver mock the deck's selection effect drives ───────────── */

// One instance is created per effect run. It records its callback, options and
// the nodes handed to `observe`, and exposes a helper to fire a synthetic entry
// the way a real observer would when a card crosses the 0.6 threshold.
const observers = [];

class MockIntersectionObserver {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.elements = new Set();
    observers.push(this);
  }

  observe(node) {
    this.elements.add(node);
  }

  unobserve(node) {
    this.elements.delete(node);
  }

  disconnect() {
    this.elements.clear();
  }

  takeRecords() {
    return [];
  }

  /**
   * Simulate `node` crossing into view at `ratio`.
   * @param {Element} node
   * @param {number} [ratio]
   */
  fire(node, ratio = 0.6) {
    this.callback([{ target: node, isIntersecting: ratio >= 0.6, intersectionRatio: ratio }], this);
  }
}

/** The live observer is the last one constructed by the current effect run. */
function currentObserver() {
  return observers[observers.length - 1];
}

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeAll(() => {
  // The device frame inside each card needs a ResizeObserver to mount.
  globalThis.ResizeObserver ??= NoopObserver;
  // jsdom implements neither of these layout APIs the controls lean on.
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

beforeEach(() => {
  observers.length = 0;
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * Render the deck with a controlled `activeId` and a spy `onSelect`.
 * @param {string} [activeId]
 */
function renderDeck(activeId = PROJECTS[0].id) {
  const onSelect = vi.fn();
  const utils = render(
    <ThemeContext.Provider value={THEMES.dark}>
      <ProjectDeck activeId={activeId} onSelect={onSelect} className="lg:hidden" />
    </ThemeContext.Provider>,
  );
  return { ...utils, onSelect };
}

/** Card element for a given project id, carried on the `data-project-id` hook. */
function cardFor(container, id) {
  return container.querySelector(`[data-project-id="${id}"]`);
}

describe("observer-driven selection", () => {
  it("registers one observer at threshold 0.6 over every card", () => {
    const { container } = renderDeck();
    const observer = currentObserver();

    expect(observers).toHaveLength(1);
    expect(observer.options.threshold).toBe(0.6);
    expect(observer.elements.size).toBe(PROJECTS.length);
    for (const project of PROJECTS) {
      expect(observer.elements.has(cardFor(container, project.id))).toBe(true);
    }
  });

  it("selects the card that crosses the 0.6 threshold", () => {
    const { container, onSelect } = renderDeck();
    const target = PROJECTS[2];

    currentObserver().fire(cardFor(container, target.id), 0.6);

    expect(onSelect).toHaveBeenCalledWith(target.id);
  });

  it("ignores a card below the threshold", () => {
    const { container, onSelect } = renderDeck();

    currentObserver().fire(cardFor(container, PROJECTS[2].id), 0.4);

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("does not re-announce the already-active card", () => {
    const active = PROJECTS[1];
    const { container, onSelect } = renderDeck(active.id);

    currentObserver().fire(cardFor(container, active.id), 0.9);

    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("dot navigation", () => {
  it("exposes one labelled tab per project to assistive technology", () => {
    const { getByRole } = renderDeck();
    const tablist = getByRole("tablist", { name: /go to project/i });
    const tabs = within(tablist).getAllByRole("tab");

    expect(tabs).toHaveLength(PROJECTS.length);
    PROJECTS.forEach((project, i) => {
      expect(tabs[i]).toHaveAccessibleName(new RegExp(`${i + 1}:.*${project.title}`, "i"));
    });
  });

  it("marks the active project's tab selected", () => {
    const { getByRole } = renderDeck(PROJECTS[2].id);
    const tabs = within(getByRole("tablist")).getAllByRole("tab");

    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
  });

  it("calls onSelect with the tapped project when a dot is activated", () => {
    const { getByRole, onSelect } = renderDeck();
    const tabs = within(getByRole("tablist")).getAllByRole("tab");

    fireEvent.click(tabs[3]);

    expect(onSelect).toHaveBeenCalledWith(PROJECTS[3].id);
  });
});

describe("step navigation", () => {
  it("advances to the next project", () => {
    const { getByRole, onSelect } = renderDeck(PROJECTS[0].id);

    fireEvent.click(getByRole("button", { name: /next project/i }));

    expect(onSelect).toHaveBeenCalledWith(PROJECTS[1].id);
  });

  it("steps back to the previous project", () => {
    const { getByRole, onSelect } = renderDeck(PROJECTS[2].id);

    fireEvent.click(getByRole("button", { name: /previous project/i }));

    expect(onSelect).toHaveBeenCalledWith(PROJECTS[1].id);
  });

  it("disables the previous control at the first project", () => {
    const { getByRole, onSelect } = renderDeck(PROJECTS[0].id);
    const prev = getByRole("button", { name: /previous project/i });

    expect(prev).toBeDisabled();
    fireEvent.click(prev);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("disables the next control at the last project", () => {
    const last = PROJECTS[PROJECTS.length - 1];
    const { getByRole, onSelect } = renderDeck(last.id);
    const next = getByRole("button", { name: /next project/i });

    expect(next).toBeDisabled();
    fireEvent.click(next);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("gives the step controls a 44px coarse-pointer hit area", () => {
    const { getByRole } = renderDeck();

    for (const label of [/previous project/i, /next project/i]) {
      const button = getByRole("button", { name: label });
      expect(button.className).toContain("h-11");
      expect(button.className).toContain("w-11");
    }
  });
});

describe("deck hint", () => {
  it("reads \"swipe to explore →\"", () => {
    const { getByText } = renderDeck();
    expect(getByText("swipe to explore →")).toBeInTheDocument();
  });
});

describe("one presentation per breakpoint", () => {
  // jsdom resolves no media queries, so the single-presentation guarantee is
  // asserted through the breakpoint gates: the desktop matrix is `hidden lg:block`
  // and the deck is mounted under `lg:hidden`, so exactly one is visible at any
  // width (R8.1).
  it("gates the desktop matrix to lg and up", () => {
    const { container } = render(<Portfolio />);
    const matrix = container.querySelector('section[aria-labelledby="work-heading"]');

    expect(matrix).not.toBeNull();
    expect(matrix.className).toContain("hidden");
    expect(matrix.className).toContain("lg:block");
  });

  it("mounts the deck under a lg:hidden wrapper", () => {
    const { container } = render(<Portfolio />);
    const deck = container.querySelector('section[aria-label^="Project deck"]');

    expect(deck).not.toBeNull();
    expect(deck.closest(".lg\\:hidden")).not.toBeNull();
  });
});
