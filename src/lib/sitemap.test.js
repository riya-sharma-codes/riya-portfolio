import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { PROJECTS } from "../data/projects.js";
import { SECTIONS } from "../data/sections.js";
import { SITE_ORIGIN, absoluteDeepLink } from "./deepLink.js";
import { buildSitemap, escapeXml, sitemapEntries } from "./sitemap.js";

/**
 * The committed artefact, so the test catches a stale `public/sitemap.xml`.
 *
 * Resolved from the Vitest root rather than `import.meta.url`: the jsdom
 * environment rewrites module URLs to `http:`, which `readFileSync` rejects.
 */
const COMMITTED = readFileSync(join(process.cwd(), "public/sitemap.xml"), "utf8");

/** @param {string} xml */
const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc);

describe("escapeXml", () => {
  it("escapes the five XML metacharacters", () => {
    expect(escapeXml("&<>\"'")).toBe("&amp;&lt;&gt;&quot;&apos;");
  });

  it("does not double-escape an ampersand it just introduced", () => {
    expect(escapeXml("a&b")).toBe("a&amp;b");
    expect(escapeXml("<a&b>")).toBe("&lt;a&amp;b&gt;");
  });

  it("leaves a string with no metacharacters untouched", () => {
    expect(escapeXml("https://example.com/projects/aiqa")).toBe(
      "https://example.com/projects/aiqa",
    );
  });
});

describe("sitemapEntries", () => {
  it("leads with the home page at top priority", () => {
    const [first] = sitemapEntries(PROJECTS, SECTIONS);

    expect(first).toEqual({ loc: `${SITE_ORIGIN}/`, priority: "1.0" });
  });

  it("emits one entry per project at its Deep_Link", () => {
    const entries = sitemapEntries(PROJECTS, []);

    expect(entries.slice(1)).toEqual(
      PROJECTS.map((project) => ({
        loc: absoluteDeepLink(project.id),
        priority: "0.8",
      })),
    );
  });

  it("emits one entry per section as a home-page fragment", () => {
    const entries = sitemapEntries([], SECTIONS);

    expect(entries.slice(1)).toEqual(
      SECTIONS.map((section) => ({
        loc: `${SITE_ORIGIN}/#${section.id}`,
        priority: "0.5",
      })),
    );
  });

  it("counts one entry per registry record plus the home page", () => {
    expect(sitemapEntries(PROJECTS, SECTIONS)).toHaveLength(
      PROJECTS.length + SECTIONS.length + 1,
    );
  });

  it("ranks home above a project above a section", () => {
    const priorities = sitemapEntries(PROJECTS, SECTIONS).map((e) => Number(e.priority));

    expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
  });

  it("still yields the home page when both registries are empty", () => {
    expect(sitemapEntries()).toEqual([{ loc: `${SITE_ORIGIN}/`, priority: "1.0" }]);
  });

  it("produces no duplicate locations", () => {
    const locs = sitemapEntries(PROJECTS, SECTIONS).map((e) => e.loc);

    expect(new Set(locs).size).toBe(locs.length);
  });
});

describe("buildSitemap", () => {
  const xml = buildSitemap(PROJECTS, SECTIONS);

  it("opens with the XML declaration and the sitemap namespace", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  });

  it("closes the urlset and ends with a newline", () => {
    expect(xml.trimEnd().endsWith("</urlset>")).toBe(true);
    expect(xml.endsWith("\n")).toBe(true);
  });

  it("renders every entry location in order", () => {
    expect(locsOf(xml)).toEqual(sitemapEntries(PROJECTS, SECTIONS).map((e) => e.loc));
  });

  it("escapes a location that contains an ampersand", () => {
    const rendered = buildSitemap([], [{ id: "a&b" }]);

    expect(rendered).toContain(`<loc>${SITE_ORIGIN}/#a&amp;b</loc>`);
    expect(rendered).not.toContain("#a&b<");
  });

  it("omits lastmod, which no registry record can substantiate", () => {
    expect(xml).not.toContain("<lastmod>");
  });

  it("matches the committed public/sitemap.xml", () => {
    expect(COMMITTED).toBe(xml);
  });
});
