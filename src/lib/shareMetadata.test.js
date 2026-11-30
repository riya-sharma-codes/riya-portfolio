import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { PROFILE } from "../data/content.js";
import { SITE_ORIGIN } from "./deepLink.js";
import {
  CANONICAL_URL,
  SITE_CARD,
  absoluteUrl,
  personSchema,
  serialisePersonSchema,
} from "./shareMetadata.js";

/**
 * The real document, so the markup is what is asserted rather than a fixture.
 *
 * Resolved from the Vitest root rather than `import.meta.url`: the jsdom
 * environment rewrites module URLs to `http:`, which `readFileSync` rejects.
 */
const HTML = readFileSync(join(process.cwd(), "index.html"), "utf8");

/**
 * Read a `<meta>` content value by its `property` or `name` attribute.
 *
 * @param {string} key
 * @returns {?string}
 */
function metaContent(key) {
  const pattern = new RegExp(
    `<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"\\s*/>`,
    "i",
  );
  return HTML.match(pattern)?.[1] ?? null;
}

/**
 * The parsed JSON-LD block from the document head.
 *
 * @returns {Record<string, unknown>}
 */
function parseJsonLd() {
  const body = HTML.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  )?.[1];
  if (!body) throw new Error("index.html carries no application/ld+json block");
  return JSON.parse(body);
}

/**
 * R6.5 names the fields the schema must carry. These assertions are about
 * presence and provenance: every value has to come from `PROFILE`, because a
 * hand-maintained schema is how a stale job title ends up in search results
 * long after the page itself was corrected.
 */
describe("personSchema", () => {
  it("declares a schema.org Person", () => {
    const schema = personSchema();

    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("Person");
  });

  it("carries name, job title, employer, skill list and social profiles", () => {
    const schema = personSchema();

    expect(schema.name).toBe(PROFILE.name);
    expect(schema.jobTitle).toBe(PROFILE.role);
    expect(schema.worksFor).toEqual({
      "@type": "Organization",
      name: PROFILE.company,
    });
    expect(schema.knowsAbout).toEqual(PROFILE.coreStack);
    expect(schema.sameAs).toContain(PROFILE.linkedin);
  });

  it("points url at the canonical origin and email at a mailto", () => {
    const schema = personSchema();

    expect(schema.url).toBe(CANONICAL_URL);
    expect(schema.email).toBe(`mailto:${PROFILE.email}`);
  });

  it("omits a social profile the owner has not supplied", () => {
    const schema = personSchema({ ...PROFILE, github: null });

    expect(schema.sameAs).toEqual([PROFILE.linkedin]);
    expect(schema.sameAs).not.toContain(null);
  });

  it("includes a social profile once it is supplied", () => {
    const github = "https://github.com/example";

    expect(personSchema({ ...PROFILE, github }).sameAs).toEqual([
      PROFILE.linkedin,
      github,
    ]);
  });

  it("copies the skill list rather than aliasing it", () => {
    personSchema().knowsAbout.push("Fortran");

    expect(PROFILE.coreStack).not.toContain("Fortran");
  });
});

describe("serialisePersonSchema", () => {
  it("round-trips through JSON.parse", () => {
    expect(JSON.parse(serialisePersonSchema())).toEqual(personSchema());
  });

  it("escapes a less-than so a value cannot close the script block", () => {
    const serialised = serialisePersonSchema(
      personSchema({ ...PROFILE, name: "</script><b>x" }),
    );

    expect(serialised).not.toContain("</script>");
    expect(JSON.parse(serialised).name).toBe("</script><b>x");
  });
});

/**
 * `index.html` restates these values as literal markup because a static
 * document cannot import a module. That duplication is only safe if something
 * fails when the two drift, which is what this block is.
 */
describe("index.html share metadata", () => {
  it("embeds the same Person schema the module builds", () => {
    expect(parseJsonLd()).toEqual(personSchema());
  });

  it("declares the Open Graph title, description, type, url and image", () => {
    expect(metaContent("og:title")).toBe(SITE_CARD.title);
    expect(metaContent("og:description")).toBe(SITE_CARD.description);
    expect(metaContent("og:type")).toBe(SITE_CARD.type);
    expect(metaContent("og:url")).toBe(CANONICAL_URL);
    expect(metaContent("og:image")).toBe(absoluteUrl(SITE_CARD.image));
  });

  it("declares the Open Graph image at 1200 by 630", () => {
    expect(metaContent("og:image:width")).toBe(SITE_CARD.imageWidth);
    expect(metaContent("og:image:height")).toBe(SITE_CARD.imageHeight);
  });

  it("declares a large-image Twitter card with its own title, description and image", () => {
    expect(metaContent("twitter:card")).toBe("summary_large_image");
    expect(metaContent("twitter:title")).toBe(SITE_CARD.title);
    expect(metaContent("twitter:description")).toBe(SITE_CARD.description);
    expect(metaContent("twitter:image")).toBe(absoluteUrl(SITE_CARD.image));
  });

  it("gives every preview image alternative text", () => {
    expect(metaContent("og:image:alt")).toBeTruthy();
    expect(metaContent("twitter:image:alt")).toBeTruthy();
  });

  it("links a canonical URL at the production origin", () => {
    expect(HTML).toContain(`<link rel="canonical" href="${CANONICAL_URL}" />`);
    expect(CANONICAL_URL.startsWith(SITE_ORIGIN)).toBe(true);
  });

  it("links the favicon pair and the 180 pixel touch icon", () => {
    expect(HTML).toContain('href="/favicon.svg" type="image/svg+xml"');
    expect(HTML).toContain('href="/favicon.ico"');
    expect(HTML).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"');
  });

  it("keeps the document title and meta description aligned with the card", () => {
    expect(HTML).toContain(`<title>${SITE_CARD.title}</title>`);
    expect(metaContent("description")).toBe(SITE_CARD.description);
  });
});
