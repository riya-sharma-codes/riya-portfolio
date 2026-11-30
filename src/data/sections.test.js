import { describe, it, expect } from "vitest";
import { SECTIONS, section } from "./sections";

// The registry is consumed by SectionLabel, the climber markers, palette
// navigation and sitemap generation. Duplicate ids or a silent miss would
// surface as a wrong anchor or a blank label far from the cause.
describe("SECTIONS registry", () => {
  it("has unique ids", () => {
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
  });

  it("numbers sections sequentially from 01", () => {
    expect(SECTIONS.map((s) => s.index)).toEqual(["01", "02", "03", "04", "05"]);
  });

  it("resolves a known id to its entry", () => {
    expect(section("work")).toEqual({ id: "work", index: "02", label: "Production Systems" });
  });

  it("throws on an unknown id", () => {
    expect(() => section("nope")).toThrow(/unknown section id/);
  });
});
