// Feature: portfolio-interactive-revamp, Property 3: Theme token parity
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { THEMES } from "./themes";

/**
 * Value shapes the token set is allowed to hold. A token read by `style` and a
 * token read by `className` are not interchangeable, so a key whose shape
 * differs between entries breaks one theme while the other looks fine — the
 * failure mode this property exists to catch.
 */
const HEX = /^#[0-9a-f]{6}$/i;
const RGBA = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/;
const RGB_TRIPLE = /^\d{1,3},\d{1,3},\d{1,3}$/;

/** One Tailwind utility: optional variant prefixes, a base, an arbitrary value, an opacity suffix. */
const CLASS_TOKEN = /^(?:[a-z-]+:)*-?[a-z][a-z0-9-]*(?:\[[^\]]+\])?(?:\/(?:\[[\d.]+\]|\d{1,3}))?$/;

const isClassList = (value) =>
  value.trim().length > 0 && value.trim().split(/\s+/).every((t) => CLASS_TOKEN.test(t));

/**
 * Name a value's shape, or return `null` when it matches none of the sanctioned
 * shapes. Returning `null` rather than a catch-all keeps the property from
 * degrading into a tautology: an unrecognised value fails instead of passing.
 *
 * @param {unknown} value
 * @returns {"number" | "hex" | "rgba" | "rgb-triple" | "class" | null}
 */
export const shapeOf = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? "number" : null;
  if (typeof value !== "string") return null;
  if (HEX.test(value)) return "hex";
  if (RGBA.test(value)) return "rgba";
  if (RGB_TRIPLE.test(value)) return "rgb-triple";
  if (isClassList(value)) return "class";
  return null;
};

const KEYS = [...new Set([...Object.keys(THEMES.dark), ...Object.keys(THEMES.light)])];

describe("Property 3: Theme token parity", () => {
  // **Validates: Requirements 23.2**
  it("defines every key in both entries with the same value shape", () => {
    fc.assert(
      fc.property(fc.constantFrom(...KEYS), (key) => {
        expect(Object.hasOwn(THEMES.dark, key), `dark is missing "${key}"`).toBe(true);
        expect(Object.hasOwn(THEMES.light, key), `light is missing "${key}"`).toBe(true);

        const darkShape = shapeOf(THEMES.dark[key]);
        const lightShape = shapeOf(THEMES.light[key]);

        expect(darkShape, `dark.${key} has an unrecognised shape: ${THEMES.dark[key]}`).not.toBeNull();
        expect(lightShape, `light.${key} has an unrecognised shape: ${THEMES.light[key]}`).not.toBeNull();
        expect(darkShape, `shape mismatch on "${key}"`).toBe(lightShape);
      }),
      { numRuns: 100 },
    );
  });

  it("covers the whole key set, so the property quantifies over something", () => {
    expect(KEYS.length).toBe(Object.keys(THEMES.dark).length);
    expect(KEYS.length).toBe(Object.keys(THEMES.light).length);
    expect(KEYS.length).toBeGreaterThan(40);
  });
});

// Guards the classifier itself. If `shapeOf` accepted anything, the parity
// property above would hold for any token set at all.
describe("shapeOf", () => {
  it("names each sanctioned shape", () => {
    expect(shapeOf(0.14)).toBe("number");
    expect(shapeOf("#030712")).toBe("hex");
    expect(shapeOf("rgba(3,7,18,0.72)")).toBe("rgba");
    expect(shapeOf("20,184,166")).toBe("rgb-triple");
    expect(shapeOf("hover:bg-white/[0.025] backdrop-blur-md")).toBe("class");
  });

  it("does not confuse a bare colour with a class list", () => {
    expect(shapeOf("bg-[#030712]")).toBe("class");
    expect(shapeOf("#030712")).toBe("hex");
  });

  it("rejects values outside the sanctioned shapes", () => {
    for (const bad of ["", "   ", "#0307", "rgb(3,7)", "20,184", "not a class!", null, undefined, {}, NaN]) {
      expect(shapeOf(bad), `expected ${String(bad)} to be unclassifiable`).toBeNull();
    }
  });
});
