// Feature: portfolio-interactive-revamp, Property 1: Deep_Link round trip
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { PROJECTS } from "../data/projects";
import { SITE_ORIGIN, absoluteDeepLink, parseDeepLink, serialiseDeepLink } from "./deepLink";

/**
 * The property is quantified over the real identifier set rather than arbitrary
 * strings: `parseDeepLink` resolves only identifiers that name an existing
 * project, so a generator over free strings would be testing rejection
 * (Property 2) instead of the round trip.
 */
const IDS = PROJECTS.map((project) => project.id);

/** The canonical serialised form — the only shape direction 2 claims to preserve. */
const DEEP_LINKS = IDS.map(serialiseDeepLink);

describe("Property 1: Deep_Link round trip", () => {
  // **Validates: Requirements 16.5, 16.6**
  it("parses the serialised Deep_Link of any identifier back to that identifier", () => {
    fc.assert(
      fc.property(fc.constantFrom(...IDS), (id) => {
        expect(parseDeepLink(serialiseDeepLink(id)), `path form of "${id}"`).toBe(id);
        expect(parseDeepLink(absoluteDeepLink(id)), `absolute form of "${id}"`).toBe(id);
      }),
      { numRuns: 100 },
    );
  });

  // **Validates: Requirements 16.5, 16.6**
  it("serialises the parsed identifier of any valid Deep_Link back to that string", () => {
    fc.assert(
      fc.property(fc.constantFrom(...DEEP_LINKS), (link) => {
        const id = parseDeepLink(link);
        expect(id, `"${link}" should resolve to an identifier`).not.toBeNull();
        expect(serialiseDeepLink(id)).toBe(link);
      }),
      { numRuns: 100 },
    );
  });

  // Without this the two properties above hold trivially over an empty domain.
  it("quantifies over a non-empty identifier set", () => {
    expect(IDS.length).toBeGreaterThan(0);
    expect(new Set(IDS).size, "identifiers must be unique to round-trip").toBe(IDS.length);
  });

  it("keeps the absolute form anchored to the site origin", () => {
    expect(absoluteDeepLink(IDS[0])).toBe(`${SITE_ORIGIN}${serialiseDeepLink(IDS[0])}`);
  });
});
