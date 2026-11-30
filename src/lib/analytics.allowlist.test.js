// Feature: portfolio-interactive-revamp, Property 9: Analytics payload allowlist
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fc from "fast-check";
import { track, EVENT_NAMES, PAYLOAD_KEYS } from "./analytics";

/**
 * Lives apart from `analytics.test.js` because the two quantify over opposite
 * input spaces. The unit tests fix a handful of call sites a human thought of;
 * this file assumes the call site is hostile — any key, any value, including
 * ones no reviewer would write — and asserts the transport still only ever
 * carries allowlisted dimensions.
 *
 * The observation point is deliberately the transport, not `sanitiseProps`.
 * The guarantee of Requirement 7.2 is about what leaves the browser, so a test
 * that inspected the filter directly could pass while `track` bypassed it.
 */

/** Everything handed to `navigator.sendBeacon`, newest last. */
let sent = [];

const installed = new Set();

/**
 * @param {string} key
 * @param {unknown} value
 */
function stubNavigator(key, value) {
  Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
  installed.add(key);
}

/**
 * Read back the JSON the module handed to the transport. jsdom's `Blob` exposes
 * no `text()`, so `FileReader` is the available route to its contents — which
 * is why the properties below are async.
 *
 * @param {{ blob: Blob }} call
 */
async function payloadOf(call) {
  const text = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(call.blob);
  });
  return { raw: text, json: JSON.parse(text) };
}

beforeEach(() => {
  sent = [];
  stubNavigator("sendBeacon", (url, blob) => {
    sent.push({ url, blob });
    return true;
  });
  // Dropping a hostile key warns in dev. Expected on nearly every run here, so
  // silence it rather than drown the reporter in 100 runs of noise.
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  for (const key of installed) delete navigator[key];
  installed.clear();
  vi.restoreAllMocks();
});

const eventName = fc.constantFrom(...EVENT_NAMES);

/**
 * Values that carry exactly what Property 9 forbids: the owner's address, a
 * cookie pair, an opaque per-visitor id, free-form prose. Planted as literals
 * so the assertions can search the transmitted bytes for them by name — a
 * stronger check than inspecting the parsed object, since it also catches a
 * value smuggled through the event name or some future envelope field.
 */
const IDENTIFYING_VALUES = Object.freeze([
  "riya.sharma@example.com",
  "mailto:riya.sharma@example.com",
  "session=9f2a1c; theme=dark",
  "_ga=GA1.2.1234567890.1699999999",
  "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
  "Visitor said they found the site on 3 Feb",
  "192.168.1.14",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
]);

/** Keys an over-eager or careless call site might plausibly pass. */
const IDENTIFYING_KEYS = Object.freeze([
  "email",
  "visitorId",
  "userId",
  "sessionId",
  "clientId",
  "cookie",
  "ip",
  "userAgent",
  "referrer",
  "note",
  "utm_term",
  "__proto__",
  "constructor",
  "toString",
  "name",
  "props",
]);

/** A value the allowlist is meant to permit: a slug, a deep-link path, a count. */
const safeValue = fc.oneof(
  fc.stringMatching(/^[a-z0-9][a-z0-9_-]{0,20}$/),
  fc.stringMatching(/^\/[a-z0-9/_-]{1,40}$/),
  fc.integer({ min: 0, max: 999 }),
  fc.boolean(),
);

/**
 * Deliberately wide: named hostile values, named hostile keys, arbitrary text
 * and arbitrary structure all share the same generator so a payload can mix
 * a legitimate dimension with an identifier in a single call.
 */
const hostileValue = fc.oneof(
  fc.constantFrom(...IDENTIFYING_VALUES),
  fc.string({ unit: "binary", maxLength: 80 }),
  fc.double(),
  fc.constant(null),
  fc.constant(undefined),
  fc.array(fc.string({ maxLength: 8 }), { maxLength: 4 }),
  fc.record({ nested: fc.string({ maxLength: 8 }) }),
  fc.anything({ maxDepth: 2 }),
);

const anyKey = fc.oneof(
  fc.constantFrom(...PAYLOAD_KEYS),
  fc.constantFrom(...IDENTIFYING_KEYS),
  fc.string({ unit: "binary", maxLength: 24 }),
);

/**
 * Built from entries through `Object.fromEntries` rather than `fc.dictionary`
 * so a generated `__proto__` key lands as an own property instead of mutating
 * the generated object's prototype — otherwise that case would silently test
 * an empty payload.
 */
const anyProps = fc
  .array(fc.tuple(anyKey, fc.oneof(safeValue, hostileValue)), { maxLength: 8 })
  .map((entries) => Object.fromEntries(entries));

/** The argument may not even be an object; `track` is public API. */
const anyPropsArgument = fc.oneof(
  anyProps,
  fc.constant(undefined),
  fc.constant(null),
  fc.string({ maxLength: 12 }),
  fc.integer(),
  fc.array(fc.string({ maxLength: 6 }), { maxLength: 3 }),
);

/**
 * Independent restatement of the permitted value shape. Copied rather than
 * imported from the module under test on purpose: importing the regex would
 * make the property agree with whatever the implementation currently allows,
 * including a mistake.
 */
function describesNoIdentifier(value) {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string") return false;
  if (value.length > 64) return false;
  return !/[@.=;:,%\s<>"'{}()[\]\\]/.test(value);
}

/**
 * The hostile values the permitted value shape can actually exclude — the ones
 * carrying a character an address, a cookie pair or free-form prose cannot do
 * without. Those must never appear in the transmitted bytes, whatever key they
 * arrive under.
 *
 * The opaque UUID above is deliberately not in this set: hex and dashes are the
 * same alphabet a project slug uses, so no shape rule can tell the two apart.
 * Property 9 quantifies over the events the application emits, and every `id` it
 * emits is a published Project_Record identifier. Excluding a slug-shaped token
 * would mean narrowing values to the published id and section sets, which is a
 * stronger contract than the design declares.
 */
const EXCLUDABLE_VALUES = IDENTIFYING_VALUES.filter((value) => !describesNoIdentifier(value));

describe("Property 9: Analytics payload allowlist", () => {
  // **Validates: Requirements 7.2**
  it("transmits no payload key outside the declared allowlist", async () => {
    await fc.assert(
      fc.asyncProperty(eventName, anyPropsArgument, async (name, props) => {
        sent = [];
        track(name, props);

        for (const call of sent) {
          const { json } = await payloadOf(call);
          const keys = Object.keys(json.props);
          for (const key of keys) {
            expect(PAYLOAD_KEYS, `key "${key}" reached the transport`).toContain(key);
          }
          expect(json.name).toBe(name);
          expect(Object.keys(json)).toEqual(["name", "props"]);
        }
      }),
      { numRuns: 100 },
    );
  });

  // **Validates: Requirements 7.2**
  it("transmits no value that could carry an address, a cookie or a free-form identifier", async () => {
    // An empty scan set would make the raw-body half of this property vacuous.
    expect(EXCLUDABLE_VALUES.length).toBeGreaterThan(5);

    await fc.assert(
      fc.asyncProperty(eventName, anyPropsArgument, async (name, props) => {
        sent = [];
        track(name, props);

        for (const call of sent) {
          const { raw, json } = await payloadOf(call);
          for (const [key, value] of Object.entries(json.props)) {
            expect(
              describesNoIdentifier(value),
              `key "${key}" carried ${JSON.stringify(value)}`,
            ).toBe(true);
          }
          for (const identifier of EXCLUDABLE_VALUES) {
            expect(raw, `transmitted body leaked ${identifier}`).not.toContain(identifier);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  // **Validates: Requirements 7.2**
  it("sends nothing at all for an event name the application does not declare", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ unit: "binary", maxLength: 32 }).filter((raw) => !EVENT_NAMES.includes(raw)),
        anyPropsArgument,
        async (name, props) => {
          sent = [];
          expect(track(name, props)).toBe(false);
          expect(sent).toHaveLength(0);
        },
      ),
      { numRuns: 100 },
    );
  });
});

/**
 * Without this, a `track` that dropped every key — or never sent at all —
 * would satisfy the properties above. It pins the permitting side only as far
 * as that guard needs: allowlisted keys holding permitted values survive the
 * round trip unchanged.
 */
describe("the allowlist is not vacuous", () => {
  it("transmits allowlisted keys holding permitted values unchanged", async () => {
    await fc.assert(
      fc.asyncProperty(
        eventName,
        fc
          .array(fc.tuple(fc.constantFrom(...PAYLOAD_KEYS), safeValue), { minLength: 1, maxLength: 6 })
          .map((entries) => Object.fromEntries(entries)),
        async (name, props) => {
          sent = [];
          expect(track(name, props)).toBe(true);
          expect(sent).toHaveLength(1);

          const { json } = await payloadOf(sent[0]);
          expect(json.props).toEqual(props);
        },
      ),
      { numRuns: 100 },
    );
  });
});
