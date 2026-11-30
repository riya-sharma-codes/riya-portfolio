// Feature: portfolio-interactive-revamp, Property 4: Token contrast floors
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { THEMES } from "./themes";
import { INDICATOR_FLOOR, TEXT_FLOOR, contrastRatio, parseHex } from "./contrast";

/**
 * The contrast pairs the token store declares in its own docblock, as data.
 *
 * Only hex-valued tokens appear here: a Tailwind class or a translucent fill
 * has no single resolved colour to measure, so composing it would mean
 * inventing a background the browser never paints. The pairs below are exactly
 * the ones the design commits to — Cover_Art text on the Cover_Art surface
 * (R2.4), the focus ring on the page surface (R15.8), and the accent and
 * climber-marker pairs that carry R22.7's text and indicator floors.
 *
 * `kind` picks the floor: `text` is held to 4.5:1, `indicator` to 3:1.
 */
const DECLARED_PAIRS = [
  { fg: "coverHeading", bg: "coverBgHex", kind: "text", requirement: "2.4" },
  { fg: "coverSub", bg: "coverBgHex", kind: "text", requirement: "2.4" },
  { fg: "onAccent", bg: "accent", kind: "text", requirement: "22.7" },
  { fg: "focusRing", bg: "pageHex", kind: "indicator", requirement: "15.8" },
  { fg: "markerIdle", bg: "pageHex", kind: "indicator", requirement: "22.7" },
  { fg: "markerActive", bg: "pageHex", kind: "indicator", requirement: "22.7" },
];

const FLOORS = { text: TEXT_FLOOR, indicator: INDICATOR_FLOOR };

const MODES = /** @type {const} */ (["dark", "light"]);

/** Round for reporting only, so a failure message names a readable ratio. */
const report = (ratio) => `${ratio.toFixed(2)}:1`;

describe("Property 4: Token contrast floors", () => {
  // **Validates: Requirements 2.4, 15.8, 22.7**
  it("holds every declared pair in both token sets to its WCAG floor", () => {
    fc.assert(
      fc.property(fc.constantFrom(...MODES), fc.constantFrom(...DECLARED_PAIRS), (mode, pair) => {
        const tokens = THEMES[mode];
        const { fg, bg, kind, requirement } = pair;
        const floor = FLOORS[kind];
        const where = `${mode}.${fg} on ${mode}.${bg} (R${requirement})`;

        const ratio = contrastRatio(tokens[fg], tokens[bg]);
        expect(ratio, `${where}: both tokens must resolve to a measurable colour`).not.toBeNull();
        expect(
          ratio,
          `${where}: ${kind} needs ${floor}:1, measured ${report(ratio)}`,
        ).toBeGreaterThanOrEqual(floor);
      }),
      { numRuns: 100 },
    );
  });

  // Non-vacuity. The assertion above would pass on an empty pair list, on a
  // list that named only one theme, or if `contrastRatio` returned something
  // that compared true against everything. Each guard below closes one of
  // those escape routes.
  it("quantifies over a non-empty space covering both themes and both floors", () => {
    expect(DECLARED_PAIRS.length).toBeGreaterThan(0);
    expect(MODES.length).toBe(2);
    expect([...new Set(DECLARED_PAIRS.map((p) => p.kind))].sort()).toEqual(["indicator", "text"]);
    expect([...new Set(DECLARED_PAIRS.map((p) => p.requirement))].sort()).toEqual([
      "15.8",
      "2.4",
      "22.7",
    ]);
  });

  it("names only tokens that exist as hex in both entries", () => {
    for (const { fg, bg } of DECLARED_PAIRS) {
      for (const key of [fg, bg]) {
        for (const mode of MODES) {
          expect(Object.hasOwn(THEMES[mode], key), `${mode} is missing "${key}"`).toBe(true);
          expect(parseHex(THEMES[mode][key]), `${mode}.${key} is not a hex token`).not.toBeNull();
        }
      }
    }
  });

  it("measures a real ratio for every pair, not a constant", () => {
    const ratios = MODES.flatMap((mode) =>
      DECLARED_PAIRS.map(({ fg, bg }) => contrastRatio(THEMES[mode][fg], THEMES[mode][bg])),
    );

    expect(ratios).toHaveLength(MODES.length * DECLARED_PAIRS.length);
    expect(ratios.every((r) => Number.isFinite(r))).toBe(true);
    expect(new Set(ratios.map((r) => r.toFixed(2))).size).toBeGreaterThan(1);
  });

  // The floors have to be falsifiable: a token pair that genuinely fails must
  // measure below the floor through the same code path the property uses.
  it("would reject a pair that misses its floor", () => {
    expect(contrastRatio(THEMES.dark.coverSub, THEMES.light.coverBgHex)).toBeLessThan(TEXT_FLOOR);
    expect(contrastRatio(THEMES.dark.pageHex, THEMES.dark.coverBgHex)).toBeLessThan(
      INDICATOR_FLOOR,
    );
  });
});
