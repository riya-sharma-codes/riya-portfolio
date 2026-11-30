/**
 * Privacy-respecting usage measurement (Requirement 7).
 *
 * One transport, one shape, no state: `track(name, props)` hands a JSON blob to
 * `navigator.sendBeacon` and returns. There is no queue, no retry, no client id
 * and no cookie — measurement that outlives a single call would need storage,
 * and storage is the thing this module is built to avoid (R7.2).
 *
 * The endpoint is same-origin (`/_vercel/insights/event`), so no project code or
 * visitor data crosses to a third-party host; the platform aggregates without
 * persisting an IP.
 *
 * Two refusals are deliberate and silent at runtime:
 * - Do Not Track short-circuits before any transport is constructed (R7.4).
 * - A failed or absent transport drops the event rather than surfacing an error,
 *   because a measurement failure must never interrupt rendering (R7.3).
 *
 * Programmer mistakes are a different matter and do warn, in dev only: an
 * unknown event name or a payload key outside the allowlist is a bug in the
 * call site, and a silent drop there would hide it until the dashboard was empty.
 */

/**
 * Same-origin collector. Requests never leave the site origin, so the payload
 * is not exposed to a third party even before the allowlist narrows it.
 */
const ENDPOINT = "/_vercel/insights/event";

/**
 * The named events of Requirement 7.1. Call sites import these rather than
 * passing string literals, so a typo is a build-visible missing property
 * instead of an event that quietly never appears in the dashboard.
 *
 * @type {Readonly<Record<"pageView" | "projectSelect" | "paletteOpen" | "resumeDownload" | "tourStart", string>>}
 */
export const EVENTS = Object.freeze({
  pageView: "page_view",
  projectSelect: "project_select",
  paletteOpen: "palette_open",
  resumeDownload: "resume_download",
  tourStart: "tour_start",
});

/** @type {readonly string[]} */
export const EVENT_NAMES = Object.freeze(Object.values(EVENTS));

/**
 * The declared payload allowlist (Property 9 / R7.2). Every key is a value the
 * site already publishes — a project identifier, a section slug, the control
 * that triggered the event, a position within a known list. None of them can
 * carry who the visitor is.
 *
 * Adding a key here is the moment to ask whether it identifies anyone. Anything
 * absent is dropped rather than sent.
 *
 * @type {readonly string[]}
 */
export const PAYLOAD_KEYS = Object.freeze(["id", "section", "source", "path", "index", "count"]);

/**
 * Permitted shape for a string payload value: a slug, a path or a short label.
 *
 * The bound does structural work, not cosmetic work. Excluding `@`, `.`, `=`,
 * `;`, whitespace and anything over 64 characters makes an email address, a
 * cookie pair and a free-form note all unrepresentable, so the no-identifier
 * guarantee holds by construction instead of by review.
 */
const SAFE_STRING = /^[a-z0-9/_-]{1,64}$/i;

/**
 * Is transmission permitted in this environment?
 *
 * @returns {boolean}
 */
function isTrackingAllowed() {
  if (typeof navigator === "undefined") return false; // prerender, SSR, node
  if (navigator.doNotTrack === "1") return false; // R7.4
  return typeof navigator.sendBeacon === "function";
}

/**
 * Keep only allowlisted keys holding values of a permitted shape.
 *
 * Filtering rather than rejecting the whole event is the safer default: a bad
 * key costs one dimension, where a hard rejection would cost the event.
 *
 * @param {Record<string, unknown>} [props]
 * @returns {Record<string, string | number | boolean>}
 */
function sanitiseProps(props) {
  if (!props || typeof props !== "object") return {};

  /** @type {Record<string, string | number | boolean>} */
  const clean = {};
  for (const [key, value] of Object.entries(props)) {
    if (!PAYLOAD_KEYS.includes(key)) {
      warn(`dropped payload key "${key}" — not in the allowlist`);
      continue;
    }
    if (!isSafeValue(value)) {
      warn(`dropped payload key "${key}" — value shape is not permitted`);
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

/**
 * @param {unknown} value
 * @returns {value is string | number | boolean}
 */
function isSafeValue(value) {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  return typeof value === "string" && SAFE_STRING.test(value);
}

/**
 * Record a usage event. Never throws, never blocks, never stores.
 *
 * @param {string} name One of {@link EVENT_NAMES}
 * @param {Record<string, unknown>} [props] Keys drawn from {@link PAYLOAD_KEYS}
 * @returns {boolean} Whether the event was handed to the transport
 */
export function track(name, props) {
  if (!EVENT_NAMES.includes(name)) {
    warn(`unknown event name "${name}" — not sent`);
    return false;
  }
  if (!isTrackingAllowed()) return false;

  const body = JSON.stringify({ name, props: sanitiseProps(props) });
  try {
    // A `false` return means the user agent refused to queue the beacon. Same
    // outcome as a throw: the event is dropped and never retried (R7.3).
    return navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" })) === true;
  } catch {
    return false;
  }
}

/**
 * Dev-only diagnostic for call-site bugs. Production stays silent so a
 * measurement problem never reaches a visitor's console.
 *
 * @param {string} message
 */
function warn(message) {
  if (import.meta.env?.DEV) console.warn(`[analytics] ${message}`);
}
