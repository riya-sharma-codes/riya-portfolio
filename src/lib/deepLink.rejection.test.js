// Feature: portfolio-interactive-revamp, Property 2: Deep_Link rejection
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parseDeepLink, serialiseDeepLink, SITE_ORIGIN } from "./deepLink";
import { PROJECTS } from "../data/projects";

/**
 * Lives apart from the round-trip property (Property 1) because the two pull in
 * opposite directions: that one quantifies over the accepted language, this one
 * over everything outside it. Keeping them in one file invites a generator
 * written for acceptance to be reused for rejection, where an overlap between
 * the two input spaces silently turns one of the properties into a tautology.
 */
const KNOWN_IDS = PROJECTS.map((project) => project.id);

/**
 * Identifier segments that name no project, by construction. Delimiters are
 * excluded so the segment cannot change the *shape* of the generated link —
 * shape rejection is covered separately below, and mixing the two would leave
 * it unclear which cause produced the `null`. `%` is excluded for the same
 * reason: percent-escapes are their own category.
 */
const unknownId = fc
  .string({ minLength: 1, maxLength: 24 })
  .filter((raw) => !/[/?#%.\\]/.test(raw) && raw.trim() !== "" && !KNOWN_IDS.includes(raw));

/** A real identifier, used to prove traversal rejection is not just a bad-id rejection. */
const knownId = fc.constantFrom(...KNOWN_IDS);

/** Well-formed Deep_Link shapes — path, legacy fragment, absolute — naming nothing. */
const unknownTarget = fc.oneof(
  unknownId.map((id) => serialiseDeepLink(id)),
  unknownId.map((id) => `${serialiseDeepLink(id)}/`),
  unknownId.map((id) => `${serialiseDeepLink(id)}?utm_source=x`),
  unknownId.map((id) => `#/${id}`),
  unknownId.map((id) => `${SITE_ORIGIN}${serialiseDeepLink(id)}`),
  unknownId.map((id) => serialiseDeepLink(id.toUpperCase() + "-nope")),
);

/**
 * Traversal attempts wrapped around a *known* identifier. The id would resolve
 * on its own, so a `null` here can only come from the traversal being refused —
 * which is the point of the category.
 */
const traversal = knownId.chain((id) =>
  fc.constantFrom(
    `/projects/../${id}`,
    `/projects/./${id}`,
    `/projects//${id}`,
    `/../projects/${id}`,
    `/./projects/${id}`,
    `//projects/${id}`,
    `/projects/${id}/..`,
    `/projects/${id}/../${id}`,
    `/projects/%2e%2e/${id}`,
    `/projects/..%2f..%2f${id}`,
    `/projects/%2e%2e%2f${id}`,
    `#/../${id}`,
    `#/projects/../${id}`,
    `/projects/..`,
    `/projects/.`,
  ),
);

/** Percent-escapes that cannot be decoded at all. */
const malformedEscape = fc.constantFrom(
  "/projects/%",
  "/projects/%zz",
  "/projects/%E0%A4%A",
  "/projects/%C0%80",
  "/projects/aiq%",
  "#/%",
);

/**
 * Strings that are not Deep_Link-shaped: wrong depth, wrong namespace, missing
 * root, bare fragments and query-only input. Each names a known project where
 * one would fit, so the rejection is attributable to the shape.
 */
const wrongShape = knownId.chain((id) =>
  fc.constantFrom(
    "",
    "/",
    "/projects",
    "/projects/",
    `/${id}`,
    `${id}`,
    `projects/${id}`,
    `/PROJECTS/${id}`,
    `/Projects/${id}`,
    `/project/${id}`,
    `/projects/${id}/extra`,
    `/projects/${id}/screens/1`,
    `/work/projects/${id}`,
    `#${id}`,
    "#/",
    "#",
    `?id=${id}`,
    `?project=${id}#top`,
    `mailto:someone@example.com?subject=${id}`,
    "http://",
    "https://",
    `javascript:alert("${id}")`,
  ),
);

/**
 * Arbitrary text. Sound without re-implementing the parser: every identifier
 * `parseDeepLink` can return is `decodeURIComponent` of one input segment, so
 * with no `%` present the decode is the identity and any returned identifier
 * must appear verbatim in the input. Excluding inputs that contain a known id
 * therefore excludes every input that could resolve — an over-approximation,
 * which is the safe direction for a rejection property.
 */
const unrelatedText = fc
  .string({ unit: "binary", maxLength: 60 })
  .filter((raw) => !raw.includes("%") && !KNOWN_IDS.some((id) => raw.includes(id)));

/** Anything that is not a string at all. */
const nonString = fc.anything().filter((value) => typeof value !== "string");

const notADeepLink = fc.oneof(
  unknownTarget,
  traversal,
  malformedEscape,
  wrongShape,
  unrelatedText,
  nonString,
);

describe("Property 2: Deep_Link rejection", () => {
  // **Validates: Requirements 16.3**
  it("returns null for any input that is not the Deep_Link of a known project", () => {
    fc.assert(
      fc.property(notADeepLink, (input) => {
        expect(parseDeepLink(input), `expected ${JSON.stringify(input)} to be rejected`).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it("rejects unknown identifiers in every accepted link shape", () => {
    fc.assert(
      fc.property(unknownTarget, (input) => {
        expect(parseDeepLink(input), `expected ${JSON.stringify(input)} to be rejected`).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it("rejects traversal even when the segments name a real project", () => {
    fc.assert(
      fc.property(traversal, (input) => {
        expect(parseDeepLink(input), `expected ${JSON.stringify(input)} to be rejected`).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it("rejects malformed input without throwing", () => {
    fc.assert(
      fc.property(fc.oneof(malformedEscape, wrongShape, nonString), (input) => {
        expect(() => parseDeepLink(input)).not.toThrow();
        expect(parseDeepLink(input), `expected ${JSON.stringify(input)} to be rejected`).toBeNull();
      }),
      { numRuns: 100 },
    );
  });
});

// Without this, a `parseDeepLink` that returned `null` unconditionally would
// satisfy every property above. It fixes the accepting side only as far as
// needed for that guard; the round-trip itself is Property 1's subject.
describe("rejection is not vacuous", () => {
  it("still resolves the Deep_Link of every known project", () => {
    expect(KNOWN_IDS.length).toBeGreaterThan(0);
    for (const id of KNOWN_IDS) {
      expect(parseDeepLink(serialiseDeepLink(id))).toBe(id);
    }
  });
});
