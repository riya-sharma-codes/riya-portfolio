import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  findUnresolvedScreens,
  locateUnderPublic,
  toPublicRelativePath,
} from "./check-screens.mjs";
import { PROJECTS } from "../src/data/projects.js";

describe("toPublicRelativePath", () => {
  it("strips the leading slash so the path can be joined to public/", () => {
    expect(toPublicRelativePath("/images/aiqa-home.jpg")).toBe("images/aiqa-home.jpg");
  });

  it("drops a query or hash suffix", () => {
    expect(toPublicRelativePath("/images/a.jpg?width=800")).toBe("images/a.jpg");
    expect(toPublicRelativePath("/images/a.jpg#top")).toBe("images/a.jpg");
  });

  it("rejects a path that would climb out of public/", () => {
    expect(toPublicRelativePath("/../src/images/aiqa-home.jpg")).toBeNull();
  });

  it("rejects empty, blank and missing src values", () => {
    expect(toPublicRelativePath("")).toBeNull();
    expect(toPublicRelativePath("   ")).toBeNull();
    expect(toPublicRelativePath("/")).toBeNull();
    expect(toPublicRelativePath(undefined)).toBeNull();
  });
});

describe("locateUnderPublic", () => {
  /** @type {string} */
  let publicDir;

  beforeAll(() => {
    publicDir = mkdtempSync(join(tmpdir(), "check-screens-"));
    mkdirSync(join(publicDir, "images", "nested"), { recursive: true });
    writeFileSync(join(publicDir, "images", "shot.jpg"), "fixture");
  });

  afterAll(() => rmSync(publicDir, { recursive: true, force: true }));

  it("resolves a file that exists", () => {
    expect(locateUnderPublic(publicDir, "images/shot.jpg")).toBeNull();
  });

  it("reports a missing file with the path it looked for", () => {
    const detail = locateUnderPublic(publicDir, "images/absent.jpg");

    expect(detail).toContain("images/absent.jpg");
  });

  it("reports a case mismatch and names the file on disk", () => {
    // Would silently pass on case-insensitive macOS and 404 on the build host.
    expect(locateUnderPublic(publicDir, "images/Shot.JPG")).toContain('"shot.jpg"');
  });

  it("reports a directory declared where a file is expected", () => {
    expect(locateUnderPublic(publicDir, "images/nested")).toContain("not a file");
  });

  it("reports a missing intermediate directory", () => {
    expect(locateUnderPublic(publicDir, "og/absent/shot.jpg")).toContain("og");
  });
});

describe("findUnresolvedScreens", () => {
  /** @type {string} */
  let publicDir;

  beforeAll(() => {
    publicDir = mkdtempSync(join(tmpdir(), "check-screens-scan-"));
    mkdirSync(join(publicDir, "images"), { recursive: true });
    writeFileSync(join(publicDir, "images", "one.jpg"), "fixture");
  });

  afterAll(() => rmSync(publicDir, { recursive: true, force: true }));

  it("reports every unresolved path in one pass, not just the first", () => {
    const projects = [
      { id: "a", screens: [{ src: "/images/one.jpg" }, { src: "/images/two.jpg" }] },
      { id: "b", screens: [{ src: "/images/three.jpg" }] },
    ];

    const violations = findUnresolvedScreens(projects, publicDir);

    expect(violations).toHaveLength(2);
    expect(violations.map((v) => v.src)).toEqual(["/images/two.jpg", "/images/three.jpg"]);
    expect(violations[0]).toMatchObject({ project: "a", index: 1 });
  });

  it("never fails on a deliberately empty screens array", () => {
    const withheld = [
      { id: "crm", imagery: { status: "withheld" }, screens: [] },
      { id: "ocr-vision", imagery: { status: "withheld" } },
    ];

    expect(findUnresolvedScreens(withheld, publicDir)).toEqual([]);
  });

  it("checks declared paths even when imagery is withheld", () => {
    const stale = [{ id: "crm", imagery: { status: "withheld" }, screens: [{ src: "/gone.jpg" }] }];

    expect(findUnresolvedScreens(stale, publicDir)).toHaveLength(1);
  });

  it("reports a src that is not a path under public/", () => {
    const projects = [{ id: "a", screens: [{ src: "../src/images/aiqa-home.jpg" }] }];

    expect(findUnresolvedScreens(projects, publicDir)[0].detail).toContain("not a path under");
  });

  it("reports nothing when every declared path resolves", () => {
    const projects = [{ id: "a", screens: [{ src: "/images/one.jpg" }] }];

    expect(findUnresolvedScreens(projects, publicDir)).toEqual([]);
  });

  it("holds the real PROJECTS array to R1.5", () => {
    expect(findUnresolvedScreens(PROJECTS, "public")).toEqual([]);
  });
});
