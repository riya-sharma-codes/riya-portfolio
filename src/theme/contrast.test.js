import { describe, it, expect } from "vitest";
import { contrastRatio, parseHex, relativeLuminance } from "./contrast";

describe("parseHex", () => {
  it("reads six-digit and three-digit forms to the same channels", () => {
    expect(parseHex("#ffffff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex("#000000")).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseHex("#14b8a6")).toEqual({ r: 20, g: 184, b: 166 });
    expect(parseHex("#fff")).toEqual(parseHex("#ffffff"));
    expect(parseHex("#0a0")).toEqual({ r: 0, g: 170, b: 0 });
  });

  it("is case insensitive and tolerates surrounding whitespace", () => {
    expect(parseHex("#14B8A6")).toEqual(parseHex("#14b8a6"));
    expect(parseHex("  #14b8a6  ")).toEqual(parseHex("#14b8a6"));
  });

  it("returns null rather than guessing at anything else", () => {
    for (const bad of [
      "",
      "#",
      "#ff",
      "#ffff",
      "#fffffff",
      "#12345g",
      "ffffff",
      "rgb(255,255,255)",
      "rgba(255,255,255,0.5)",
      "bg-[#030712]",
      "white",
      null,
      undefined,
      0,
      {},
    ]) {
      expect(parseHex(bad), `expected ${JSON.stringify(bad)} to be unparseable`).toBeNull();
    }
  });
});

describe("relativeLuminance", () => {
  // The two fixed points of the WCAG transfer function.
  it("puts white at 1 and black at 0", () => {
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 10);
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 10);
  });

  // A fully saturated primary linearises to exactly its channel weight, which
  // pins the weights and the companding curve independently of each other.
  it("returns each channel weight for the matching sRGB primary", () => {
    expect(relativeLuminance("#ff0000")).toBeCloseTo(0.2126, 10);
    expect(relativeLuminance("#00ff00")).toBeCloseTo(0.7152, 10);
    expect(relativeLuminance("#0000ff")).toBeCloseTo(0.0722, 10);
  });

  it("uses the linear segment below the companding knee", () => {
    // 10/255 = 0.0392…, under the knee, so luminance is the linear term.
    expect(relativeLuminance("#0a0a0a")).toBeCloseTo(10 / 255 / 12.92, 12);
  });

  it("increases monotonically with lightness", () => {
    const steps = ["#000000", "#404040", "#808080", "#c0c0c0", "#ffffff"].map(relativeLuminance);
    for (let i = 1; i < steps.length; i += 1) {
      expect(steps[i]).toBeGreaterThan(steps[i - 1]);
    }
  });

  it("returns null on unparseable input", () => {
    expect(relativeLuminance("rgba(3,7,18,0.72)")).toBeNull();
    expect(relativeLuminance(undefined)).toBeNull();
  });
});

describe("contrastRatio", () => {
  // Reference pairs named in the spec.
  it("scores black on white at 21:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 10);
  });

  it("scores a colour against itself at 1:1", () => {
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 10);
    expect(contrastRatio("#000000", "#000000")).toBeCloseTo(1, 10);
    expect(contrastRatio("#14b8a6", "#14b8a6")).toBeCloseTo(1, 10);
  });

  // #767676 is the canonical grey that just clears AA on white and #777777 the
  // one that just misses, so this fixes the scale either side of the 4.5 floor.
  it("places the canonical AA boundary greys either side of 4.5", () => {
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("is symmetric in its arguments", () => {
    expect(contrastRatio("#0d9488", "#f8fafc")).toBeCloseTo(contrastRatio("#f8fafc", "#0d9488"), 12);
  });

  it("stays within the [1, 21] range the definition allows", () => {
    for (const [a, b] of [
      ["#000000", "#ffffff"],
      ["#030712", "#5eead4"],
      ["#475569", "#eef2f7"],
      ["#011a16", "#0d9488"],
    ]) {
      const ratio = contrastRatio(a, b);
      expect(ratio).toBeGreaterThanOrEqual(1);
      expect(ratio).toBeLessThanOrEqual(21);
    }
  });

  it("returns null when either colour is unparseable", () => {
    expect(contrastRatio("#ffffff", "transparent")).toBeNull();
    expect(contrastRatio("nope", "#ffffff")).toBeNull();
    expect(contrastRatio(null, undefined)).toBeNull();
  });
});
