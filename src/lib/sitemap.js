/**
 * `sitemap.xml` generation (R6.6).
 *
 * Pure and DOM-free so it can be unit tested directly and called from both
 * `scripts/sitemap.mjs` and, later, `scripts/prerender.mjs` — the registries are
 * the only input, so a project or section added to `PROJECTS` / `SECTIONS` is in
 * the sitemap without anyone editing XML.
 *
 * Origins come from `SITE_ORIGIN` rather than a parameter: `absoluteDeepLink`
 * already reads it, and a second source would let the canonical link and the
 * sitemap disagree about where the site lives.
 */
import { SITE_ORIGIN, absoluteDeepLink } from "./deepLink.js";

/**
 * Crawler priority bands. The home page outranks a project page, which outranks
 * an in-page section anchor — these are hints, not guarantees, and exist only so
 * the three kinds of entry are not presented as equally important.
 */
const PRIORITY = { home: "1.0", project: "0.8", section: "0.5" };

/** XML metacharacters, in the order that keeps `&` from double-escaping. */
const ESCAPES = [
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&apos;"],
];

/**
 * Escape a URL for XML text content.
 *
 * Current ids and section slugs are all `[a-z-]`, so nothing needs escaping
 * today. It is done anyway because the registries are editable content: a
 * query string with an `&` in a future entry would otherwise emit invalid XML.
 *
 * @param {string} value
 * @returns {string}
 */
export function escapeXml(value) {
  return ESCAPES.reduce((text, [from, to]) => text.split(from).join(to), value);
}

/**
 * Every URL the sitemap advertises, in crawl-priority order.
 *
 * Sections are emitted as root-page fragments (`/#work`) because they are
 * anchors on the single page, not routes — `parseDeepLink` resolves no section
 * to a document of its own. They are listed so the registry stays the one
 * source of truth for what the site contains, not because a crawler is expected
 * to treat a fragment as a separate page.
 *
 * @param {Array<{ id: string }>} projects
 * @param {Array<{ id: string }>} sections
 * @returns {Array<{ loc: string, priority: string }>}
 */
export function sitemapEntries(projects = [], sections = []) {
  return [
    { loc: `${SITE_ORIGIN}/`, priority: PRIORITY.home },
    ...projects.map((project) => ({ loc: absoluteDeepLink(project.id), priority: PRIORITY.project })),
    ...sections.map((section) => ({ loc: `${SITE_ORIGIN}/#${section.id}`, priority: PRIORITY.section })),
  ];
}

/**
 * Render the sitemap document.
 *
 * `lastmod` is deliberately omitted: nothing in the repo records when a project
 * record last changed, and stamping every entry with the build date would claim
 * a freshness the content does not have.
 *
 * @param {Array<{ id: string }>} projects
 * @param {Array<{ id: string }>} sections
 * @returns {string} A complete `sitemap.xml`, newline-terminated
 */
export function buildSitemap(projects, sections) {
  const urls = sitemapEntries(projects, sections).map(
    ({ loc, priority }) => `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <priority>${priority}</priority>\n  </url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}
