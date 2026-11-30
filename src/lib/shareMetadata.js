/**
 * Share_Metadata values for the document head (R6.1–R6.5).
 *
 * Pure and DOM-free. The root `index.html` carries these values as literal
 * markup — a static file cannot import a module — so this module exists to give
 * the values one authoritative definition that a test can hold the markup
 * against, and that `scripts/prerender.mjs` (task 13.3) can reuse when it swaps
 * in per-project tags. Without it the generic card and the per-project cards
 * would each carry their own copy of the site defaults.
 *
 * Nothing here is rendered by the app at runtime.
 */
import { PROFILE } from "../data/content.js";
import { SITE_ORIGIN } from "./deepLink.js";

/**
 * The generic link-preview card, used for every URL that is not a project
 * Deep_Link.
 *
 * The copy is deliberately not `PROFILE.summary`: a preview card is truncated
 * by every platform that renders it, so it leads with the shipped-work counts
 * rather than the first sentence of a paragraph.
 *
 * `image` names a file the owner has not supplied yet (see tasks.md "Owner
 * Content Tasks"). The path is declared regardless so the deficiency is one
 * missing binary rather than missing markup.
 */
export const SITE_CARD = {
  title: "Riya Sharma — React Native & Frontend Engineer",
  description:
    "Riya Sharma — React Native & Frontend Engineer. 3+ mobile apps shipped, 4 web apps delivered, 1st place SAS Tech Hackathon 2024.",
  /** 1200×630, under 300 KB (R6.3). Pending owner content. */
  image: "/og/site.png",
  imageWidth: "1200",
  imageHeight: "630",
  type: "website",
};

/** Absolute URL for a root-relative asset path. */
export const absoluteUrl = (path) => `${SITE_ORIGIN}${path}`;

/**
 * The canonical production URL for the home document (R6.4).
 *
 * Trailing slash included so it matches the sitemap's home entry exactly;
 * a canonical link that disagrees with the sitemap is the common way to split
 * indexing signal across two URLs for one page.
 */
export const CANONICAL_URL = `${SITE_ORIGIN}/`;

/**
 * Build the JSON-LD `Person` schema (R6.5).
 *
 * `sameAs` is filtered rather than padded: `PROFILE.github` is null until the
 * owner supplies it, and emitting a guessed or empty profile URL would publish
 * a broken claim in machine-readable form, which is harder to spot than a
 * broken link in the page.
 *
 * @param {typeof PROFILE} [profile]
 * @returns {Record<string, unknown>} A schema.org Person, ready to serialise
 */
export function personSchema(profile = PROFILE) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: profile.role,
    url: CANONICAL_URL,
    email: `mailto:${profile.email}`,
    description: profile.summary,
    worksFor: { "@type": "Organization", name: profile.company },
    knowsAbout: [...profile.coreStack],
    sameAs: [profile.linkedin, profile.github].filter(
      (url) => typeof url === "string" && url !== "",
    ),
  };
}

/**
 * Serialise the Person schema for a `<script type="application/ld+json">` body.
 *
 * `<` is escaped because a `</script` sequence inside the JSON would otherwise
 * terminate the block early. No current field can contain one; the escape is
 * here because the fields are editable content.
 *
 * @param {Record<string, unknown>} [schema]
 * @returns {string}
 */
export function serialisePersonSchema(schema = personSchema()) {
  return JSON.stringify(schema, null, 2).split("<").join("\\u003c");
}
