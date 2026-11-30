#!/usr/bin/env node
/**
 * Build-time guard for R23.6: component markup must resolve colour through
 * `useT()`, never through a literal value.
 *
 * Scans `src/**\/*.jsx` and exits non-zero listing every literal colour with
 * its file, line and value. All violations are reported in one pass so a fix
 * does not have to be driven one build failure at a time.
 *
 * Why "literal" is load-bearing in the match rules: `src/theme/themes.js`
 * exports an `rgba(triple, alpha)` helper, so `rgba(t.accentRgb, 0.5)` IS the
 * sanctioned token path and appears throughout the app. Only a call whose
 * first channel is a bare number — `rgba(20,184,166,0.28)` — hard-codes a
 * colour. Matching every `rgba(` would flag the correct pattern as an error.
 *
 * Scope choices:
 *   - `.jsx` only, per the requirement. `themes.js` is therefore already out
 *     of scope, but it stays on an explicit allowlist so a future
 *     `themes.jsx` could not slip the net.
 *   - `*.test.jsx` is excluded. Tests legitimately carry literal colours as
 *     fixtures and assertion targets; the requirement is about the component
 *     surfaces a visitor sees.
 *   - Hex shorthand (`#fff`) and alpha hex (`#ffffff80`) are matched alongside
 *     `#rrggbb`. A check that stopped at six digits would be bypassable by
 *     writing one fewer character.
 *
 * Usage: `node scripts/check-tokens.mjs [rootDir]` (rootDir defaults to `src`).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_ROOT = "src";
const SCANNED_SUFFIX = ".jsx";
const TEST_SUFFIX = ".test.jsx";
const SKIPPED_DIRS = new Set(["node_modules", "dist", "coverage"]);

/** Files allowed to hold literal colours. The theme store is the only one. */
const ALLOWLIST = new Set(["src/theme/themes.js", "src/theme/themes.jsx"]);

/** `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa` — longest alternative first. */
const HEX = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})(?![\da-f])/gi;

/**
 * `rgb(`/`rgba(` whose first channel is a bare number, not a token read.
 *
 * The leading guard rejects a longer identifier ending in `rgba` and member
 * access like `x.rgba(`, but deliberately allows `_` so a literal buried in a
 * Tailwind arbitrary value (`[text-shadow:0_1px_2px_rgba(0,0,0,0.25)]`) is
 * still caught — Tailwind writes spaces as underscores.
 */
const FUNCTIONAL = /(?<![a-z\d$.])rgba?\(\s*[\d.][^)]*\)/gi;

/** @typedef {{ file: string, line: number, value: string }} Violation */

/** Normalise to posix separators so allowlist comparison is platform-stable. */
const toPosix = (path) => path.split("\\").join("/");

/**
 * Collect every literal colour on one line, ordered by column.
 *
 * @param {string} text
 * @returns {string[]} The offending values, as written
 */
function matchLine(text) {
  const hits = [];
  for (const re of [HEX, FUNCTIONAL]) {
    for (const m of text.matchAll(re)) hits.push({ at: m.index, value: m[0] });
  }
  return hits.sort((a, b) => a.at - b.at).map((hit) => hit.value);
}

/**
 * Find literal colours in a source string.
 *
 * @param {string} source
 * @returns {Array<{ line: number, value: string }>}
 */
export function findLiteralColours(source) {
  const found = [];
  source.split(/\r?\n/).forEach((text, index) => {
    for (const value of matchLine(text)) found.push({ line: index + 1, value });
  });
  return found;
}

/**
 * Yield every scannable `.jsx` path under `dir`, recursively.
 *
 * @param {string} dir
 * @returns {Generator<string>}
 */
function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIPPED_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      yield* walk(path);
    } else if (entry.name.endsWith(SCANNED_SUFFIX) && !entry.name.endsWith(TEST_SUFFIX)) {
      yield path;
    }
  }
}

/**
 * Scan a directory tree for literal colours in component markup.
 *
 * @param {string} root Directory to scan, relative to the working directory
 * @returns {Violation[]} Every violation found, in file then line order
 */
export function scanDirectory(root) {
  const violations = [];
  for (const path of walk(root)) {
    const file = toPosix(relative(process.cwd(), path) || path);
    if (ALLOWLIST.has(file)) continue;
    for (const hit of findLiteralColours(readFileSync(path, "utf8"))) {
      violations.push({ file, line: hit.line, value: hit.value });
    }
  }
  return violations;
}

/**
 * @param {string[]} argv
 * @returns {number} Process exit code
 */
function main(argv) {
  const root = argv[0] ?? DEFAULT_ROOT;
  const violations = scanDirectory(root);

  if (violations.length === 0) {
    console.log(`check-tokens: no literal colours in ${root}/**/*${SCANNED_SUFFIX}`);
    return 0;
  }

  console.error(`check-tokens: ${violations.length} literal colour(s) in ${root}/**/*${SCANNED_SUFFIX}\n`);
  for (const { file, line, value } of violations) {
    console.error(`  ${file}:${line}  ${value}`);
  }
  console.error(
    `\nColour must come from the theme store. Add a token to both entries of` +
      ` THEMES in src/theme/themes.js and read it with useT().`,
  );
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
