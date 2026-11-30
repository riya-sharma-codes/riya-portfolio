// Feature: portfolio-interactive-revamp, Property 6: Device_Chrome lock biconditional
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { render, screen, cleanup } from "@testing-library/react";
import { BrowserChrome, LOCK_TEST_ID } from "./Portfolio";
import { THEMES, ThemeContext } from "./theme/themes";

/**
 * Labels that never look like an address, so "the chrome showed a URL" and
 * "the chrome showed the label" stay distinguishable outcomes. A label that
 * happened to contain `https://` would make the honesty assertion unfalsifiable.
 */
const LABEL_CHARS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 "];

const labelArb = fc
  .tuple(
    fc.constantFrom("Internal tool", "Client app", "Corporate app", "Launching soon"),
    fc.array(fc.constantFrom(...LABEL_CHARS), { maxLength: 14 }),
  )
  .map(([kind, chars]) => {
    const suffix = chars.join("").trim();
    return suffix ? `${kind} · ${suffix}` : kind;
  });

/**
 * The `url` field is generated as a *fragment of the record* rather than a
 * value, so the absent-key case is reachable alongside `null` and a real
 * address. Crossed with `isPublic`, this produces the two shapes that separate
 * the two candidate predicates: an unreachable deployment that still carries a
 * URL string, and a public one with no URL at all. Keyed on the URL, the lock
 * would be wrong on both.
 */
const urlFieldArb = fc.oneof(
  { arbitrary: fc.webUrl().map((url) => ({ url })), weight: 3 },
  { arbitrary: fc.constant({ url: null }), weight: 2 },
  { arbitrary: fc.constant({}), weight: 1 },
);

const deploymentArb = fc
  .tuple(fc.boolean(), labelArb, urlFieldArb)
  .map(([isPublic, label, urlField]) => ({ isPublic, label, ...urlField }));

const modeArb = fc.constantFrom("dark", "light");

const hasUrl = (deployment) => typeof deployment.url === "string" && deployment.url.length > 0;

/** Combination of the two predicates under test, used for the non-vacuity guard. */
const shapeOf = (deployment) => `${deployment.isPublic ? "public" : "internal"}/${hasUrl(deployment) ? "url" : "no-url"}`;

const ALL_SHAPES = ["internal/no-url", "internal/url", "public/no-url", "public/url"];

/**
 * Renders the chrome and reports what a visitor can see. The address field is
 * the only text the chrome draws — the window dots and the navigation icons are
 * graphics — so the root's text content is the shown address or label.
 */
function renderChrome(deployment, mode) {
  const { container } = render(
    <ThemeContext.Provider value={THEMES[mode]}>
      <BrowserChrome deployment={deployment} />
    </ThemeContext.Provider>,
  );
  return { lock: screen.queryByTestId(LOCK_TEST_ID), text: container.textContent.trim() };
}

describe("Property 6: Device_Chrome lock biconditional", () => {
  // **Validates: Requirements 3.1, 3.2, 3.3**
  it("shows the lock and a URL exactly when the deployment is public, and the label otherwise", () => {
    const observed = new Set();

    fc.assert(
      fc.property(deploymentArb, modeArb, (deployment, mode) => {
        try {
          const { lock, text } = renderChrome(deployment, mode);
          observed.add(`${shapeOf(deployment)} -> ${lock ? "lock" : "no-lock"}`);

          // The biconditional itself: lock presence tracks `isPublic` alone.
          expect(
            Boolean(lock),
            `${shapeOf(deployment)}: lock presence must follow isPublic, not the url`,
          ).toBe(deployment.isPublic);

          if (deployment.isPublic) {
            // A public deployment shows its own address and never the label (R3.2).
            expect(text).toBe(deployment.url ?? "");
            expect(text).not.toBe(deployment.label);
          } else {
            // An unreachable one shows the label and no address at all (R3.1, R3.3).
            expect(text).toBe(deployment.label);
            expect(text).not.toMatch(/https?:\/\//);
            if (hasUrl(deployment)) expect(text).not.toContain(deployment.url);
          }
        } finally {
          cleanup();
        }
      }),
      { numRuns: 200 },
    );

    // Non-vacuity: the property is only meaningful if the run reached both
    // sides of the biconditional, including the two shapes where `isPublic` and
    // "has a url" disagree.
    expect([...observed].sort()).toEqual([
      "internal/no-url -> no-lock",
      "internal/url -> no-lock",
      "public/no-url -> lock",
      "public/url -> lock",
    ]);
  });

  // Guards the generator independently of the render, with a fixed seed so the
  // coverage claim above cannot quietly decay into a one-branch property.
  it("generates deployments where isPublic and the presence of a url disagree", () => {
    const shapes = new Set(fc.sample(deploymentArb, { numRuns: 300, seed: 6 }).map(shapeOf));
    expect([...shapes].sort()).toEqual(ALL_SHAPES);
  });
});
