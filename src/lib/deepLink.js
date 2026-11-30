/**
 * Deep_Link serialisation — pure, DOM-free, so the round-trip and rejection
 * properties (R16.5, R16.6, R16.3) can be quantified over without a renderer.
 *
 * A Deep_Link is a *path* (`/projects/aiqa`), not a fragment. Fragments are
 * never transmitted to the server, so a per-project Open Graph image (R6.7)
 * is unsatisfiable with one. Links shared before that change used `#/<id>`,
 * so `parseDeepLink` still resolves the legacy fragment form — the identifier
 * is the payload either way, and an old link landing on the wrong project is
 * worse than a few lines of leniency.
 *
 * Parsing is deliberately strict everywhere else: a string resolves only when
 * it is shaped like a Deep_Link *and* names a project that exists. Anything
 * else is `null`, which the app resolves to the first project with the URL
 * replaced rather than pushed (R16.3).
 */
// Extension is explicit so the build scripts, which run this module through
// plain Node rather than Vite, can resolve it.
import { PROJECTS } from "../data/projects.js";

/**
 * Site origin for absolute links.
 *
 * Placeholder: no deployed domain is recorded anywhere in the repo yet. This is
 * the Vercel default for the package name, and it is the single place to change
 * once a custom domain is live — the canonical link, the Open Graph `og:url`
 * and `scripts/prerender.mjs` all read it from here rather than hardcoding one.
 */
export const SITE_ORIGIN = "https://riya-portfolio-five-ruby.vercel.app";

/** Path segment that namespaces every Deep_Link. */
const PROJECTS_SEGMENT = "projects";

/** Known identifiers. A Deep_Link to a project that does not exist is not valid. */
const KNOWN_IDS = new Set(PROJECTS.map((project) => project.id));

/**
 * Serialise a project identifier to its Deep_Link path.
 *
 * @param {string} id
 * @returns {string} Root-relative path, e.g. `/projects/aiqa`
 */
export const serialiseDeepLink = (id) => `/${PROJECTS_SEGMENT}/${id}`;

/**
 * Absolute Deep_Link URL, for the clipboard control (R16.7) and share metadata.
 *
 * @param {string} id
 * @returns {string}
 */
export const absoluteDeepLink = (id) => `${SITE_ORIGIN}${serialiseDeepLink(id)}`;

/**
 * Resolve a pathname, a full URL or a legacy `#/<id>` fragment to a project id.
 *
 * @param {unknown} pathOrUrl
 * @returns {?string} A known project identifier, or `null`
 */
export function parseDeepLink(pathOrUrl) {
  if (typeof pathOrUrl !== "string" || pathOrUrl === "") return null;
  const route = toRoute(pathOrUrl);
  if (!route) return null;
  const id = idFromRoute(route);
  return id !== null && KNOWN_IDS.has(id) ? id : null;
}

/**
 * Reduce any accepted input to the path that carries the route.
 *
 * @param {string} raw
 * @returns {?{ path: string, legacy: boolean }} `legacy` marks the `#/<id>` form
 */
function toRoute(raw) {
  let rest = raw;
  if (/^[a-z][a-z0-9+.-]*:/i.test(rest) || rest.startsWith("//")) {
    try {
      const url = new URL(rest, SITE_ORIGIN);
      rest = `${url.pathname}${url.hash}`;
    } catch {
      return null;
    }
  }
  const hashAt = rest.indexOf("#");
  if (hashAt !== -1) {
    const fragment = rest.slice(hashAt + 1);
    // A fragment starting with `/` is a legacy route; anything else is a plain
    // in-page anchor, which leaves the path in front of it as the route.
    if (fragment.startsWith("/")) return { path: dropQuery(fragment), legacy: true };
    rest = rest.slice(0, hashAt);
  }
  return { path: dropQuery(rest), legacy: false };
}

/**
 * @param {string} path
 * @returns {string}
 */
function dropQuery(path) {
  const queryAt = path.indexOf("?");
  return queryAt === -1 ? path : path.slice(0, queryAt);
}

/**
 * Extract the identifier segment, tolerating one trailing slash and rejecting
 * traversal, empty segments and any other shape.
 *
 * @param {{ path: string, legacy: boolean }} route
 * @returns {?string} The raw identifier, not yet checked against `KNOWN_IDS`
 */
function idFromRoute({ path, legacy }) {
  if (!path.startsWith("/")) return null;
  const trimmed = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  const segments = trimmed.split("/").slice(1);
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) return null;
  if (segments.length === 2 && segments[0] === PROJECTS_SEGMENT) return decodeSegment(segments[1]);
  if (legacy && segments.length === 1) return decodeSegment(segments[0]);
  return null;
}

/**
 * Percent-decode a single segment. Malformed escapes and encoded traversal
 * (`%2e%2e`) both end up failing the `KNOWN_IDS` check in `parseDeepLink`.
 *
 * @param {string} segment
 * @returns {?string}
 */
function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
