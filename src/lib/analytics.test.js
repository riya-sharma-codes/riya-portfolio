import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { track, EVENTS, EVENT_NAMES, PAYLOAD_KEYS } from "./analytics";

/**
 * jsdom ships neither `sendBeacon` nor a writable `doNotTrack`, so both are
 * installed as own properties on `navigator` and removed again after each test.
 * Overriding the real transport is the only way to observe what the module
 * decided to send without actually sending it.
 */
const installed = new Set();

/**
 * @param {string} key
 * @param {unknown} value
 */
function stubNavigator(key, value) {
  Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
  installed.add(key);
}

/** @returns {{ calls: Array<{ url: string, body: unknown }> }} */
function stubBeacon(result = true) {
  const calls = [];
  stubNavigator("sendBeacon", (url, blob) => {
    calls.push({ url, blob });
    return result;
  });
  return calls;
}

/**
 * Read back the JSON the module handed to the transport. jsdom's `Blob` has no
 * `text()`, so `FileReader` is the available route to its contents.
 */
async function payloadOf(call) {
  const text = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(call.blob);
  });
  return JSON.parse(text);
}

beforeEach(() => {
  // Dev-only diagnostics are expected on the bad-input paths; silence keeps the
  // run readable while still letting each test assert the warning happened.
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  for (const key of installed) delete navigator[key];
  installed.clear();
  vi.restoreAllMocks();
});

describe("track", () => {
  it("sends the named event with its payload over sendBeacon", async () => {
    const calls = stubBeacon();

    expect(track(EVENTS.projectSelect, { id: "aiqa" })).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("/_vercel/insights/event");
    expect(calls[0].blob.type).toBe("application/json");
    expect(await payloadOf(calls[0])).toEqual({ name: "project_select", props: { id: "aiqa" } });
  });

  it("covers every named event of Requirement 7.1", () => {
    const calls = stubBeacon();

    for (const name of EVENT_NAMES) expect(track(name)).toBe(true);

    expect(calls).toHaveLength(5);
    expect([...EVENT_NAMES]).toEqual([
      "page_view",
      "project_select",
      "palette_open",
      "resume_download",
      "tour_start",
    ]);
  });

  it("sends an empty payload when no props are given", async () => {
    const calls = stubBeacon();

    track(EVENTS.pageView);

    expect(await payloadOf(calls[0])).toEqual({ name: "page_view", props: {} });
  });

  // R7.4
  it("constructs no transport at all while Do Not Track is set", () => {
    const calls = stubBeacon();
    stubNavigator("doNotTrack", "1");

    expect(track(EVENTS.pageView)).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("still sends when doNotTrack is unset or explicitly disabled", () => {
    const calls = stubBeacon();

    for (const value of [null, undefined, "0", "unspecified"]) {
      stubNavigator("doNotTrack", value);
      expect(track(EVENTS.pageView), `doNotTrack=${String(value)}`).toBe(true);
    }
    expect(calls).toHaveLength(4);
  });

  // R7.3
  it("drops the event when the transport throws", () => {
    stubNavigator("sendBeacon", () => {
      throw new Error("network down");
    });

    expect(() => track(EVENTS.tourStart)).not.toThrow();
    expect(track(EVENTS.tourStart)).toBe(false);
  });

  it("drops the event when the user agent refuses to queue the beacon", () => {
    stubBeacon(false);

    expect(track(EVENTS.tourStart)).toBe(false);
  });

  it("drops the event when no transport exists", () => {
    expect(navigator.sendBeacon).toBeUndefined();
    expect(track(EVENTS.pageView)).toBe(false);
  });

  it("refuses an unrecognised event name", () => {
    const calls = stubBeacon();

    expect(track("free_form_event")).toBe(false);
    expect(calls).toHaveLength(0);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("free_form_event"));
  });
});

describe("payload sanitisation", () => {
  // R7.2 — the unit-level companion to Property 9 (task 4.13).
  it("drops keys outside the allowlist", async () => {
    const calls = stubBeacon();

    track(EVENTS.projectSelect, { id: "aiqa", visitorId: "abc-123", email: "a@b.com" });

    expect(await payloadOf(calls[0])).toEqual({ name: "project_select", props: { id: "aiqa" } });
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it("drops allowlisted keys whose value could carry an identifier", async () => {
    const calls = stubBeacon();

    track(EVENTS.pageView, {
      path: "riya@example.com",
      source: "theme=dark; session=9f2",
      id: "a".repeat(65),
      section: "has spaces",
      index: Number.NaN,
      count: { nested: true },
    });

    expect(await payloadOf(calls[0])).toEqual({ name: "page_view", props: {} });
  });

  it("keeps slugs, paths, finite numbers and booleans", async () => {
    const calls = stubBeacon();

    track(EVENTS.pageView, { path: "/projects/ocr-vision", section: "work", index: 0, count: 6 });

    expect(await payloadOf(calls[0]).then((p) => p.props)).toEqual({
      path: "/projects/ocr-vision",
      section: "work",
      index: 0,
      count: 6,
    });
  });

  it("ignores a non-object props argument", async () => {
    const calls = stubBeacon();

    track(EVENTS.paletteOpen, "keyboard");

    expect(await payloadOf(calls[0])).toEqual({ name: "palette_open", props: {} });
  });

  it("declares an allowlist that cannot be widened at runtime", () => {
    expect(Object.isFrozen(PAYLOAD_KEYS)).toBe(true);
    expect(Object.isFrozen(EVENTS)).toBe(true);
  });
});
