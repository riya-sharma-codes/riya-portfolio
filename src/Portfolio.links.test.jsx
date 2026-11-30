import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, fireEvent, within } from "@testing-library/react";
import Portfolio from "./Portfolio";
import { PROFILE, RESUME } from "./data/content";
import { EVENTS } from "./lib/analytics";

// Professional links: a GitHub profile in both action groups, a resume download
// served from the site origin under a name-and-date filename, and `noreferrer`
// plus a destination-stating accessible name on every external anchor
// (R5.1, R5.2, R5.3, R5.5). Task 4.12 covers the all-anchors link-safety
// property; these cases stay at the level of the two action groups.

// `PROFILE.github` is null until the owner supplies the URL, so the mock reads
// it through a getter each render. That lets one file cover both the supplied
// and the pending state without reloading the module graph.
const owner = vi.hoisted(() => ({ github: null }));

vi.mock("./data/content", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    PROFILE: {
      ...actual.PROFILE,
      get github() {
        return owner.github;
      },
    },
  };
});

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

beforeEach(() => {
  owner.github = "https://github.com/riyaa-sharmaa";
});

afterEach(() => {
  vi.restoreAllMocks();
  // The beacon test replaces `navigator`; leave the real one for the next case.
  vi.unstubAllGlobals();
});

/** jsdom's `Blob` has no `text()`, so `FileReader` is the route to its body. */
function readBlob(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/** The two action groups of R5.1, keyed by the names the analytics calls use. */
function actionGroups(container) {
  const header = container.querySelector("header");
  const contact = container.querySelector('[aria-labelledby="contact-heading"]');

  expect(header).not.toBeNull();
  expect(contact).not.toBeNull();
  return { header, contact };
}

describe("GitHub profile link", () => {
  it("renders in both the header and the contact section when the URL is supplied", () => {
    const { container } = render(<Portfolio />);
    const groups = actionGroups(container);

    for (const group of Object.values(groups)) {
      const link = within(group).getByRole("link", { name: /github profile/i });
      expect(link).toHaveAttribute("href", owner.github);
    }
  });

  it("omits the control in both places while the URL is pending", () => {
    owner.github = null;
    const { container } = render(<Portfolio />);
    const groups = actionGroups(container);

    for (const group of Object.values(groups)) {
      expect(within(group).queryByRole("link", { name: /github/i })).toBeNull();
    }
    // No dead or guessed href anywhere in the tree, either.
    expect(container.querySelector('a[href*="github.com"]')).toBeNull();
  });
});

describe("resume download", () => {
  it("resolves to a PDF on the site origin", () => {
    const { container } = render(<Portfolio />);
    const { header } = actionGroups(container);
    const link = within(header).getByRole("link", { name: /résumé/i });

    expect(link).toHaveAttribute("href", RESUME.path);
    // Root-relative, so the file is served by this site rather than a host that
    // could expire the link.
    expect(RESUME.path.startsWith("/")).toBe(true);
    expect(RESUME.path.endsWith(".pdf")).toBe(true);
    expect(new URL(link.href).origin).toBe(window.location.origin);
  });

  it("saves under a filename carrying the profile name and the version date", () => {
    const { container } = render(<Portfolio />);
    const { header } = actionGroups(container);
    const link = within(header).getByRole("link", { name: /résumé/i });
    const slug = PROFILE.name.toLowerCase().replace(/\s+/g, "-");

    expect(link).toHaveAttribute("download", RESUME.filename);
    expect(RESUME.filename).toContain(slug);
    expect(RESUME.filename).toContain(RESUME.version);
    expect(RESUME.version).toMatch(/^\d{4}-\d{2}$/);
  });

  it("is reachable from the contact section too", () => {
    const { container } = render(<Portfolio />);
    const { contact } = actionGroups(container);

    expect(within(contact).getByRole("link", { name: /résumé/i })).toHaveAttribute("href", RESUME.path);
  });

  it("records a resume download event naming the action group used", async () => {
    const beacon = vi.fn(() => true);
    vi.stubGlobal("navigator", Object.create(navigator, { sendBeacon: { value: beacon } }));

    const { container } = render(<Portfolio />);
    const { contact } = actionGroups(container);

    // jsdom implements no navigation, so stop the click before it leaves.
    const swallow = (event) => event.preventDefault();
    document.addEventListener("click", swallow, true);
    fireEvent.click(within(contact).getByRole("link", { name: /résumé/i }));
    document.removeEventListener("click", swallow, true);

    expect(beacon).toHaveBeenCalledTimes(1);
    const [, blob] = beacon.mock.calls[0];
    expect(JSON.parse(await readBlob(blob))).toEqual({
      name: EVENTS.resumeDownload,
      props: { source: "contact" },
    });
  });
});

describe("external anchors in the action groups", () => {
  /** Anchors in a group whose href leaves this origin. */
  function externalAnchors(group) {
    return Array.from(group.querySelectorAll("a[href]")).filter((anchor) => {
      if (!/^https?:/i.test(anchor.getAttribute("href"))) return false;
      return new URL(anchor.href).origin !== window.location.origin;
    });
  }

  it("carries rel=noreferrer and a destination-stating accessible name", () => {
    const { container } = render(<Portfolio />);
    const groups = actionGroups(container);

    for (const group of Object.values(groups)) {
      const anchors = externalAnchors(group);
      // LinkedIn and GitHub — a group with no external anchor would pass this
      // check vacuously.
      expect(anchors.length).toBeGreaterThanOrEqual(2);

      for (const anchor of anchors) {
        expect(anchor.getAttribute("rel")).toContain("noreferrer");

        const name = anchor.getAttribute("aria-label") ?? anchor.textContent.trim();
        expect(name).not.toBe("");
        // The name says where the link goes, not just "click here".
        expect(name).toMatch(new RegExp(new URL(anchor.href).hostname.replace(/^www\./, "").split(".")[0], "i"));
      }
    }
  });
});
