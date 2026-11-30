import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { findLiteralColours, scanDirectory } from "./check-tokens.mjs";

/**
 * The check exists to protect R23.6, so these cases are mostly about the
 * boundary between a literal colour and a legitimate token read — a check
 * that flags `rgba(t.accentRgb, 0.5)` would be unusable.
 */
describe("findLiteralColours", () => {
  it("flags a six-digit hex with its line and value", () => {
    const source = ["const a = 1;", 'const b = "bg-[#070b14]";'].join("\n");

    expect(findLiteralColours(source)).toEqual([{ line: 2, value: "#070b14" }]);
  });

  it("flags hex shorthand and alpha hex", () => {
    expect(findLiteralColours("#fff")).toEqual([{ line: 1, value: "#fff" }]);
    expect(findLiteralColours("#ffffff80")).toEqual([{ line: 1, value: "#ffffff80" }]);
  });

  it("flags a literal rgb and rgba call", () => {
    expect(findLiteralColours("rgba(20,184,166,0.28)")).toEqual([
      { line: 1, value: "rgba(20,184,166,0.28)" },
    ]);
    expect(findLiteralColours("rgb(255, 0, 0)")).toEqual([{ line: 1, value: "rgb(255, 0, 0)" }]);
  });

  it("flags a literal buried in a Tailwind arbitrary value", () => {
    const source = "[text-shadow:0_1px_2px_rgba(0,0,0,0.25)]";

    expect(findLiteralColours(source)).toEqual([{ line: 1, value: "rgba(0,0,0,0.25)" }]);
  });

  it("reports every literal on a line, in column order", () => {
    const source = "linear-gradient(rgba(255,255,255,0.05) 1px, #abcdef)";

    expect(findLiteralColours(source)).toEqual([
      { line: 1, value: "rgba(255,255,255,0.05)" },
      { line: 1, value: "#abcdef" },
    ]);
  });

  it("allows the themes.js rgba helper applied to a token", () => {
    const source = [
      "style={{ background: rgba(t.accentRgb, 0.5) }}",
      "const x = `0 0 6px ${rgba(t.indigoRgb, 0.45)}`;",
      "animate={{ backgroundColor: rgba(isWeb ? t.indigoRgb : t.accentRgb, 0.2) }}",
    ].join("\n");

    expect(findLiteralColours(source)).toEqual([]);
  });

  it("allows token class strings and anchor hrefs", () => {
    const source = ['className={t.canvas}', 'href="#contact"', 'href="#/aiqa"', 'inert="#main"'].join(
      "\n",
    );

    expect(findLiteralColours(source)).toEqual([]);
  });

  it("returns nothing for a run of hex digits that is no colour length", () => {
    expect(findLiteralColours("#abcde")).toEqual([]);
  });

  it("returns nothing for empty source", () => {
    expect(findLiteralColours("")).toEqual([]);
  });
});

describe("scanDirectory", () => {
  /** @type {string} */
  let root;

  /**
   * Writes a fixture tree under `root/<name>`: a clean component, a test file
   * and a `.js` sibling, all of which must be ignored, plus whatever extra
   * files the caller wants scanned.
   *
   * @param {string} name
   * @param {Record<string, string>} extra Relative path → file contents
   * @returns {string} Absolute path to the fixture root
   */
  const fixture = (name, extra = {}) => {
    const dir = join(root, name);
    mkdirSync(join(dir, "nested"), { recursive: true });
    writeFileSync(join(dir, "Clean.jsx"), "<div className={t.canvas} />");
    writeFileSync(join(dir, "Fixtures.test.jsx"), 'expect(t.accent).toBe("#14b8a6");');
    writeFileSync(join(dir, "notes.js"), "const brand = '#14b8a6';");
    for (const [path, body] of Object.entries(extra)) writeFileSync(join(dir, path), body);
    return dir;
  };

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "check-tokens-"));
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("finds a literal in a nested component and names the file", () => {
    const dir = fixture("dirty", {
      "nested/Dirty.jsx": '<i style={{ color: "#fb7185" }} />',
    });

    const violations = scanDirectory(dir);

    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ line: 1, value: "#fb7185" });
    expect(violations[0].file.endsWith("nested/Dirty.jsx")).toBe(true);
  });

  it("reports nothing on a tree whose components are clean", () => {
    expect(scanDirectory(fixture("clean"))).toEqual([]);
  });
});
