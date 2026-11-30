// Feature: portfolio-interactive-revamp, Property 7: External link safety
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import fc from "fast-check";
import { render, within, cleanup, fireEvent } from "@testing-library/react";
import Portfolio from "./Portfolio";
import { PROJECTS } from "./data/projects";
import { THEME_KEY } from "./theme/useThemeMode";

/**
 * R5.5: every external link carries `rel="noreferrer"` and an accessible name
 * that states its destination.
 *
 * Anchors are *discovered from the rendered tree* rather than listed here. A
 * hardcoded list would freeze the property at today's markup and quietly stop
 * covering links added later, which is exactly the regression R5.5 guards.
 *
 * What the property quantifies over is therefore the set of page states a
 * visitor can reach: the persisted theme mode and which project they have
 * selected. Both re-render the whole tree, so the anchor set is re-derived in
 * each state instead of being read once from a single default render.
 */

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

afterEach(() => {
  localStorage.removeItem(THEME_KEY);
});

/** Stored theme values, including the two shapes `useThemeMode` has to tolerate. */
const storedThemeArb = fc.constantFrom("dark", "light", null, "", "SEPIA");

/** A visitor's project selections, as indices into the rendered project list. */
const selectionArb = fc.array(fc.nat({ max: Math.max(PROJECTS.length - 1, 0) }), { maxLength: 3 });

const collapse = (text) => text.replace(/\s+/g, " ").trim();

/**
 * Text a screen reader would read from `el`, with `aria-hidden` subtrees and
 * `hidden` elements dropped and graphics contributing their own labels. Decorative
 * icons sit inside several of these anchors, so skipping them is what separates
 * "has a name" from "has markup".
 */
function visibleText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden")) return "";
  const own = node.getAttribute("aria-label") ?? node.getAttribute("alt");
  if (own?.trim()) return ` ${own} `;
  return Array.from(node.childNodes).map(visibleText).join("");
}

/**
 * Accessible name of an anchor, in the order the naming algorithm resolves it.
 * Cross-checked against Testing Library's own computation in `assertNamed`, so a
 * divergence between this helper and the real algorithm fails the test rather
 * than silently weakening it.
 */
function accessibleName(el) {
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const referenced = labelledBy
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? "")
      .join(" ");
    if (collapse(referenced)) return collapse(referenced);
  }
  const label = el.getAttribute("aria-label");
  if (label?.trim()) return collapse(label);
  const text = collapse(visibleText(el));
  return text || collapse(el.getAttribute("title") ?? "");
}

/**
 * Off-origin http(s) target, or `null` for anything that is not an external
 * link: in-page and same-origin paths, and non-http schemes such as `mailto:`
 * and `tel:`, which hand off to a local app and transmit no referrer for a
 * `rel` to suppress.
 */
function externalTarget(href) {
  try {
    const url = new URL(href, window.location.href);
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.origin === window.location.origin ? null : url;
  } catch {
    return null;
  }
}

/**
 * Words that name where a link goes: the address itself, its host, the host's
 * distinguishing label (`linkedin` out of `www.linkedin.com`) and the words in
 * its path (`resume` out of `/riya-sharma-resume.pdf`). A name mentioning any
 * of them states its destination; "click here", an arrow or a bare icon does
 * not, which is the failure R5.5 is about.
 */
function destinationTokens(url) {
  const labels = url.hostname.toLowerCase().split(".").filter((label) => label !== "www");
  const brand = labels.slice(0, -1).sort((a, b) => b.length - a.length)[0] ?? labels[0];
  const pathWords = decodeURIComponent(url.pathname)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !["pdf", "com", "htm", "html"].includes(word));
  return [url.href, url.hostname, brand, ...pathWords].filter(Boolean).map((token) => token.toLowerCase());
}

/** Every `<a href>` in the rendered tree, paired with its external target. */
function externalAnchors(container) {
  return Array.from(container.querySelectorAll("a[href]"))
    .map((el) => ({ el, url: externalTarget(el.getAttribute("href")) }))
    .filter(({ url }) => url !== null);
}

const relTokens = (el) => (el.getAttribute("rel") ?? "").toLowerCase().split(/\s+/).filter(Boolean);

/** Renders the page in one reachable state and returns its external anchors. */
function renderState(storedTheme, selections) {
  if (storedTheme === null) localStorage.removeItem(THEME_KEY);
  else localStorage.setItem(THEME_KEY, storedTheme);

  const { container } = render(<Portfolio />);
  const cards = container.querySelectorAll("button[aria-pressed]");
  const selected = [];
  for (const index of selections) {
    const card = cards[index];
    if (!card) continue;
    fireEvent.click(card);
    selected.push(PROJECTS[index]?.id);
  }
  return { container, anchors: externalAnchors(container), selected };
}

describe("Property 7: External link safety", () => {
  // **Validates: Requirements 5.5**
  it("gives every off-origin anchor rel=noreferrer and a name that states its destination", () => {
    const hrefsSeen = new Set();
    const modesSeen = new Set();
    const idsSeen = new Set();

    fc.assert(
      fc.property(storedThemeArb, selectionArb, (storedTheme, selections) => {
        try {
          const { container, anchors, selected } = renderState(storedTheme, selections);
          modesSeen.add(document.documentElement.style.colorScheme);
          selected.forEach((id) => idsSeen.add(id));

          // Non-vacuity, per run: an empty anchor set satisfies a "for all"
          // claim trivially, so a state that renders none is itself a failure.
          expect(anchors.length, "no external anchor rendered — the property would hold vacuously").toBeGreaterThan(0);

          for (const { el, url } of anchors) {
            hrefsSeen.add(url.href);
            const where = `${url.href} (rel="${el.getAttribute("rel") ?? ""}", name="${accessibleName(el)}")`;

            expect(relTokens(el), `${where}: external anchors must carry rel="noreferrer"`).toContain("noreferrer");

            const name = accessibleName(el);
            expect(name, `${where}: external anchors need a non-empty accessible name`).not.toBe("");
            assertNamed(container, el, name, where);

            const tokens = destinationTokens(url);
            expect(
              tokens.some((token) => name.toLowerCase().includes(token)),
              `${where}: the accessible name must state the destination (one of ${tokens.join(", ")})`,
            ).toBe(true);
          }
        } finally {
          cleanup();
        }
      }),
      { numRuns: 100 },
    );


    // Non-vacuity, across the run: the property only means something if it saw
    // real links in more than one page state.
    expect(hrefsSeen.size).toBeGreaterThan(0);
    expect(modesSeen).toContain("dark");
    expect(modesSeen).toContain("light");
    expect(idsSeen.size).toBeGreaterThan(1);
    // A hundred mounts of the full tree outruns the 5s default, more so when the
    // suite runs files in parallel.
  }, 60_000);

  /**
   * Ties the local name computation to Testing Library's accessible-name query:
   * if they disagree, the anchor is absent from the role query and the check
   * fails loudly instead of the property grading itself against its own helper.
   */
  function assertNamed(container, el, name, where) {
    const byName = within(container).queryAllByRole("link", { name });
    expect(byName, `${where}: accessible name did not resolve to this anchor`).toContain(el);
  }

  it("rejects an anchor that leaks a referrer or hides its destination", () => {
    // Guards the detector itself: the checks above must be able to fail.
    const { container } = render(
      <div>
        <a href="https://example.com/x">→</a>
        <a href="https://www.linkedin.com/in/riyaa-sharmaa/" target="_blank" rel="noopener">
          LinkedIn
        </a>
      </div>,
    );
    const [arrow, noopener] = externalAnchors(container).map(({ el }) => el);

    expect(relTokens(noopener)).not.toContain("noreferrer");
    const target = externalTarget(arrow.getAttribute("href"));
    expect(destinationTokens(target).some((token) => accessibleName(arrow).toLowerCase().includes(token))).toBe(false);
  });
});
