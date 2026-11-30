import { describe, it, expect, beforeAll } from "vitest";
import { render, screen as rtl } from "@testing-library/react";
import Portfolio from "./Portfolio";
import { DISCLAIMER } from "./data/content";

// The disclaimer used to sit under the device, inside the first viewport of
// every project. It now belongs to the footer, exactly once, as real text an
// assistive technology can reach and a visitor can select (R4.1-R4.3).

// jsdom has no layout engine, so the observers the device frame and Framer
// Motion's viewport feature rely on need stubs for the full tree to mount.
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeAll(() => {
  globalThis.ResizeObserver ??= NoopObserver;
  globalThis.IntersectionObserver ??= NoopObserver;
});

/** Every element whose own text carries the disclaimer, ancestors excluded. */
function disclaimerNodes() {
  return rtl.queryAllByText(
    (_, el) =>
      Boolean(el?.textContent?.includes(DISCLAIMER)) &&
      !Array.from(el.children).some((child) => child.textContent?.includes(DISCLAIMER)),
  );
}

describe("disclaimer placement", () => {
  it("renders the disclaimer exactly once", () => {
    render(<Portfolio />);
    expect(disclaimerNodes()).toHaveLength(1);
  });

  it("renders the disclaimer inside the footer", () => {
    render(<Portfolio />);
    const [node] = disclaimerNodes();

    expect(node.closest("footer")).not.toBeNull();
  });

  it("keeps the disclaimer out of the device stage", () => {
    const { container } = render(<Portfolio />);
    const stage = container.querySelector("aside");

    expect(stage).not.toBeNull();
    expect(stage.textContent).not.toContain(DISCLAIMER);
  });

  it("keeps the device stage caption and position indicators", () => {
    const { container } = render(<Portfolio />);
    const stage = container.querySelector("aside");

    expect(stage.textContent).toContain("previewing");
    expect(stage.querySelector("[aria-hidden]")).not.toBeNull();
  });

  it("exposes the disclaimer to assistive technology as selectable text", () => {
    render(<Portfolio />);
    const [node] = disclaimerNodes();

    for (let el = node; el; el = el.parentElement) {
      expect(el.getAttribute?.("aria-hidden")).not.toBe("true");
      expect(el.className ?? "").not.toContain("select-none");
    }
    // Real text rather than an image or a pseudo-element label.
    expect(node.tagName).toBe("P");
  });
});
