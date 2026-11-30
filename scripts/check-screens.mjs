#!/usr/bin/env node
/**
 * Build-time guard for R1.5 / R1.6: every `screens[].src` declared in the
 * `PROJECTS` array must resolve to a real file under `public/`.
 *
 * A declared-but-missing path is the exact failure that put Cover_Art in front
 * of the award-winning project, and at runtime it costs a request and a visible
 * swap before the placeholder appears. Catching it at build time is cheaper.
 *
 * Reporting matches check-tokens.mjs: all violations in one pass, each with the
 * project, carousel index, path as declared and the disk location that was
 * looked for, so a fix does not have to be driven one build failure at a time.
 *
 * Two decisions worth stating:
 *   - An empty `screens` array is never a failure. A record that declares
 *     `imagery.status: "withheld"` carries no screens on purpose, and
 *     `resolveImagery` already turns that into honest Cover_Art (R1.2). The
 *     check only holds the data to promises it actually made.
 *   - Declared paths are checked regardless of `imagery.status`. Withheld
 *     status suppresses screens at render time, but a dead path left behind in
 *     the array is still rot, and it would break the moment the status flips.
 *
 * Resolution walks the path one directory entry at a time and compares names
 * exactly, rather than asking the filesystem whether the file exists. macOS is
 * case-insensitive, so `statSync` happily resolves `Aiqa-Home.jpg` on a
 * developer machine and then 404s on the Linux build host. Matching dirent
 * names makes the check case-sensitive everywhere.
 *
 * Usage: `node scripts/check-screens.mjs [publicDir]` (defaults to `public`).
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { PROJECTS } from "../src/data/projects.js";

const DEFAULT_PUBLIC_DIR = "public";
const DATA_LABEL = "src/data/projects.js";

/** @typedef {{ project: string, index: number, src: string, detail: string }} Violation */

/**
 * Normalise a declared `src` to a path relative to the public directory.
 *
 * Query and hash suffixes are dropped so an asset reference like
 * `/images/a.jpg?width=800` is checked against the file it points at. A path
 * that is empty, or that would climb out of `public/`, returns null — the
 * caller reports those rather than following them.
 *
 * @param {unknown} src
 * @returns {?string} Posix-relative path, or null when the src is unusable
 */
export function toPublicRelativePath(src) {
  const [withoutQuery] = String(src ?? "").split(/[?#]/);
  const segments = withoutQuery
    .trim()
    .split("/")
    .filter((segment) => segment !== "" && segment !== ".");

  if (segments.length === 0 || segments.includes("..")) return null;
  return segments.join("/");
}

/**
 * Describe why a path segment did not resolve inside `dir`.
 *
 * Reported separately from plain absence because a case mismatch looks like a
 * missing file on a case-insensitive machine, and naming the file that is
 * actually on disk is the whole fix.
 *
 * @param {import("node:fs").Dirent[]} entries
 * @param {string} segment
 * @returns {?string} A reason, or null when the segment matches exactly
 */
function mismatchReason(entries, segment) {
  if (entries.some((entry) => entry.name === segment)) return null;

  const lower = segment.toLowerCase();
  const nearby = entries.find((entry) => entry.name.toLowerCase() === lower);
  return nearby ? `case mismatch — disk has "${nearby.name}"` : null;
}

/**
 * Walk `relativePath` under `publicDir`, requiring an exact name match at
 * every level and a file at the end.
 *
 * @param {string} publicDir
 * @param {string} relativePath Posix-relative path, as returned by `toPublicRelativePath`
 * @returns {?string} A failure reason, or null when the path resolves to a file
 */
export function locateUnderPublic(publicDir, relativePath) {
  const segments = relativePath.split("/");
  let dir = publicDir;

  for (const [index, segment] of segments.entries()) {
    /** @type {import("node:fs").Dirent[]} */
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return `cannot read ${dir}`;
    }

    const mismatch = mismatchReason(entries, segment);
    if (mismatch) return mismatch;

    const entry = entries.find((candidate) => candidate.name === segment);
    const isLast = index === segments.length - 1;
    if (!entry) return `nothing at ${join(dir, segment)}`;
    if (isLast && !entry.isFile()) return `${join(dir, segment)} is not a file`;
    if (!isLast && !entry.isDirectory()) return `${join(dir, segment)} is not a directory`;

    dir = join(dir, segment);
  }

  return null;
}

/**
 * Check every declared screenshot path across a set of project records.
 *
 * @param {Array<{ id: string, screens?: Array<{ src: string }> }>} projects
 * @param {string} publicDir Directory that serves the site root
 * @returns {Violation[]} Every unresolved path, in project then carousel order
 */
export function findUnresolvedScreens(projects, publicDir) {
  const violations = [];

  for (const project of projects ?? []) {
    // No screens is a valid, deliberate state — see the withheld note above.
    const screens = project.screens ?? [];

    screens.forEach((screen, index) => {
      const relativePath = toPublicRelativePath(screen?.src);
      const detail = relativePath
        ? locateUnderPublic(publicDir, relativePath)
        : `not a path under ${publicDir}/`;

      if (detail) violations.push({ project: project.id, index, src: String(screen?.src), detail });
    });
  }

  return violations;
}

/**
 * Count declared screens so a passing run reports what it actually verified.
 *
 * @param {Array<{ screens?: unknown[] }>} projects
 * @returns {number}
 */
const countScreens = (projects) =>
  projects.reduce((total, project) => total + (project.screens?.length ?? 0), 0);

/**
 * @param {string[]} argv
 * @returns {number} Process exit code
 */
function main(argv) {
  const publicDir = argv[0] ?? DEFAULT_PUBLIC_DIR;
  const violations = findUnresolvedScreens(PROJECTS, publicDir);

  if (violations.length === 0) {
    console.log(
      `check-screens: ${countScreens(PROJECTS)} declared screenshot(s) resolve under ${publicDir}/`,
    );
    return 0;
  }

  console.error(
    `check-screens: ${violations.length} unresolved screenshot path(s) in ${DATA_LABEL}\n`,
  );
  for (const { project, index, src, detail } of violations) {
    console.error(`  ${project} screens[${index}]  ${src}  →  ${detail}`);
  }
  console.error(
    `\nAdd the file under ${publicDir}/, or set imagery.status to "withheld" with a` +
      ` reason and leave screens empty so the project renders honest Cover_Art.`,
  );
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
