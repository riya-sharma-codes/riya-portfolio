#!/usr/bin/env node
/**
 * Writes `public/sitemap.xml` from `PROJECTS` + `SECTIONS` (R6.6).
 *
 * Output lands in `public/` rather than `dist/` so the file is reviewable in
 * version control and `vite build` copies it like any other static asset. The
 * generation itself lives in `src/lib/sitemap.js`; this script is only the file
 * system edge, which is what keeps it testable without touching disk.
 *
 * Usage: `node scripts/sitemap.mjs [outFile]` (defaults to `public/sitemap.xml`).
 */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PROJECTS } from "../src/data/projects.js";
import { SECTIONS } from "../src/data/sections.js";
import { buildSitemap, sitemapEntries } from "../src/lib/sitemap.js";

const DEFAULT_OUT = "public/sitemap.xml";

/**
 * @param {string[]} argv
 * @returns {number} Process exit code
 */
function main(argv) {
  const out = argv[0] ?? DEFAULT_OUT;
  writeFileSync(out, buildSitemap(PROJECTS, SECTIONS), "utf8");
  console.log(`sitemap: ${sitemapEntries(PROJECTS, SECTIONS).length} url(s) written to ${out}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
