import { describe, it, expect } from "vitest";
import { PROJECTS, WITHHELD_REASON, resolveImagery } from "./projects";

// These records are the portfolio's evidence claims, so the assertions below are
// about honesty rather than shape: no invented address may reappear, and a record
// with no imagery has to say why instead of falling back to a silent placeholder.
describe("PROJECTS records", () => {
  it("has unique ids", () => {
    expect(new Set(PROJECTS.map((p) => p.id)).size).toBe(PROJECTS.length);
  });

  it("carries no top-level url field, so reachability is only readable from deployment", () => {
    expect(PROJECTS.filter((p) => "url" in p)).toEqual([]);
  });

  it("no longer references the invented ops-console or ocr-vision addresses", () => {
    const serialised = JSON.stringify(PROJECTS);
    expect(serialised).not.toMatch(/ops-console/);
    expect(serialised).not.toMatch(/ocr-vision\.app/);
  });

  it("withholds imagery with a reason and no screens on the three evidence-less records", () => {
    for (const id of ["crm", "business-ops", "ocr-vision"]) {
      const project = PROJECTS.find((p) => p.id === id);
      expect(project.imagery).toEqual({ status: "withheld", reason: WITHHELD_REASON });
      expect(project.screens).toEqual([]);
    }
  });

  it("labels every unreachable deployment without a url", () => {
    for (const { deployment } of PROJECTS) {
      expect(deployment.isPublic).toBe(false);
      expect(deployment.url).toBeNull();
      expect(deployment.label).not.toHaveLength(0);
    }
  });
});

describe("resolveImagery", () => {
  const withheld = PROJECTS.find((p) => p.id === "ocr-vision");
  const available = PROJECTS.find((p) => p.id === "aiqa");

  it("returns the screenshot at the requested index when imagery is available", () => {
    expect(resolveImagery(available, 1)).toEqual({ kind: "screenshot", screen: available.screens[1] });
  });

  it("defaults to the first screenshot", () => {
    expect(resolveImagery(available)).toEqual({ kind: "screenshot", screen: available.screens[0] });
  });

  it("returns the Cover_Art branch with the withheld reason when there are no screens", () => {
    expect(resolveImagery(withheld)).toEqual({ kind: "coverArt", reason: WITHHELD_REASON });
  });

  it("falls back to Cover_Art for an out-of-range index", () => {
    expect(resolveImagery(available, available.screens.length)).toEqual({ kind: "coverArt", reason: WITHHELD_REASON });
  });

  it("withholds imagery even when a withheld record declares screens", () => {
    const inconsistent = { ...withheld, screens: [{ src: "/images/leak.png", alt: "leak" }] };
    expect(resolveImagery(inconsistent)).toEqual({ kind: "coverArt", reason: WITHHELD_REASON });
  });

  it("never returns an empty Cover_Art reason, even when the record omits one", () => {
    const blank = { ...available, imagery: { status: "withheld", reason: "  " }, screens: [] };
    expect(resolveImagery(blank).reason).toBe(WITHHELD_REASON);
  });
});
