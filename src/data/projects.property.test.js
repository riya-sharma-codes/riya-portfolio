// Feature: portfolio-interactive-revamp, Property 5: Project record and imagery integrity
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { PROJECTS, resolveImagery } from "./projects";

/**
 * Index space the carousel can actually ask for. It deliberately overshoots the
 * longest `screens` array and includes negative and non-integer positions,
 * because the exclusivity half of the property is only interesting where
 * `resolveImagery` has to fall back — an index that always lands on a
 * screenshot would never exercise the Cover_Art branch.
 */
const MAX_SCREENS = Math.max(...PROJECTS.map((p) => p.screens?.length ?? 0));

const indexArb = fc.oneof(
  fc.integer({ min: -2, max: MAX_SCREENS + 2 }),
  fc.constantFrom(undefined, 0.5, Number.NaN),
);

/**
 * Classify a resolved imagery result as exactly one well-formed branch, or
 * `null` when it is neither — no catch-all, so a malformed result fails rather
 * than slipping through as "some other valid shape".
 *
 * @param {unknown} resolved
 * @returns {"screenshot" | "coverArt" | null}
 */
export const branchOf = (resolved) => {
  if (!resolved || typeof resolved !== "object") return null;
  const keys = Object.keys(resolved).sort().join(",");

  if (resolved.kind === "screenshot" && keys === "kind,screen") {
    const { screen } = resolved;
    const wellFormed =
      !!screen &&
      typeof screen.src === "string" &&
      screen.src.trim().length > 0 &&
      typeof screen.alt === "string" &&
      screen.alt.trim().length > 0;
    return wellFormed ? "screenshot" : null;
  }

  if (resolved.kind === "coverArt" && keys === "kind,reason") {
    return typeof resolved.reason === "string" && resolved.reason.trim().length > 0 ? "coverArt" : null;
  }

  return null;
};

describe("Property 5: Project record and imagery integrity", () => {
  // **Validates: Requirements 1.1, 3.4**
  it("declares reachability explicitly and resolves to exactly one imagery branch", () => {
    fc.assert(
      fc.property(fc.constantFrom(...PROJECTS), indexArb, (project, index) => {
        const { deployment } = project;

        expect(typeof deployment?.isPublic, `${project.id}: isPublic must be a boolean`).toBe("boolean");
        if (!deployment.isPublic) {
          expect(deployment.url, `${project.id}: an unreachable deployment must carry no url`).toBeNull();
        }

        const resolved = resolveImagery(project, index);
        expect(
          branchOf(resolved),
          `${project.id} at index ${String(index)} resolved to neither branch: ${JSON.stringify(resolved)}`,
        ).not.toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  // Non-vacuity: the property above would hold trivially if every record took
  // the same path, so confirm the quantified space reaches both branches and
  // every record.
  it("quantifies over all records and reaches both imagery branches", () => {
    expect(PROJECTS.length).toBeGreaterThan(1);

    const branches = new Set();
    const ids = new Set();
    for (const project of PROJECTS) {
      ids.add(project.id);
      for (let index = -2; index <= MAX_SCREENS + 2; index += 1) {
        branches.add(branchOf(resolveImagery(project, index)));
      }
    }

    expect(ids.size).toBe(PROJECTS.length);
    expect([...branches].sort()).toEqual(["coverArt", "screenshot"]);
  });
});

// Guards the classifier. If `branchOf` accepted loose shapes, the exclusivity
// half of the property would be unfalsifiable.
describe("branchOf", () => {
  it("names each well-formed branch", () => {
    expect(branchOf({ kind: "screenshot", screen: { src: "/images/a.jpg", alt: "a" } })).toBe("screenshot");
    expect(branchOf({ kind: "coverArt", reason: "Screens withheld" })).toBe("coverArt");
  });

  it("rejects a result that is both branches at once", () => {
    expect(branchOf({ kind: "screenshot", screen: { src: "/a.jpg", alt: "a" }, reason: "withheld" })).toBeNull();
    expect(branchOf({ kind: "coverArt", reason: "withheld", screen: { src: "/a.jpg", alt: "a" } })).toBeNull();
  });

  it("rejects a result that is neither branch", () => {
    for (const bad of [
      null,
      undefined,
      {},
      "screenshot",
      { kind: "screenshot" },
      { kind: "coverArt" },
      { kind: "coverArt", reason: "   " },
      { kind: "screenshot", screen: { src: "", alt: "a" } },
      { kind: "screenshot", screen: { src: "/a.jpg", alt: "" } },
      { kind: "unknown", reason: "withheld" },
    ]) {
      expect(branchOf(bad), `expected ${JSON.stringify(bad)} to be unclassifiable`).toBeNull();
    }
  });
});
