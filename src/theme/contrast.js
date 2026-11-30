/**
 * WCAG 2.1 relative luminance and contrast ratio, as pure functions.
 *
 * Lives beside the token store because the contrast floors in R2.4, R15.8 and
 * R22.7 are claims about token *values*, and a claim about a value is only as
 * trustworthy as the arithmetic behind it. `contrast.test.js` pins this module
 * against the reference pairs in the spec (black on white is 21:1, a colour on
 * itself is 1:1) so the contrast property is not resting on an unverified
 * calculation.
 *
 * Every entry point returns `null` on input it cannot interpret rather than
 * coercing or throwing. A silent `NaN` would make a contrast assertion pass by
 * accident; an explicit `null` makes the caller deal with it.
 *
 * Definitions: https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */

const HEX_LONG = /^#([0-9a-f]{6})$/i;
const HEX_SHORT = /^#([0-9a-f]{3})$/i;

/** Per-channel weights for relative luminance. */
const WEIGHTS = { r: 0.2126, g: 0.7152, b: 0.0722 };

/** sRGB companding knee, below which the transfer function is linear. */
const KNEE = 0.03928;

/** WCAG's flare term, which bounds the ratio to [1, 21]. */
const FLARE = 0.05;

/** WCAG AA floor for text against its background. */
export const TEXT_FLOOR = 4.5;

/** WCAG AA floor for non-text indicators against adjacent surfaces. */
export const INDICATOR_FLOOR = 3;

/**
 * Parse a `#rrggbb` or `#rgb` colour into 8-bit channels.
 *
 * @param {unknown} value
 * @returns {{ r: number, g: number, b: number } | null} `null` if unparseable
 */
export const parseHex = (value) => {
  if (typeof value !== "string") return null;
  const hex = value.trim();

  const long = HEX_LONG.exec(hex);
  if (long) {
    const n = Number.parseInt(long[1], 16);
    return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
  }

  const short = HEX_SHORT.exec(hex);
  if (short) {
    const [r, g, b] = [...short[1]].map((d) => Number.parseInt(d + d, 16));
    return { r, g, b };
  }

  return null;
};

/**
 * Linearise one 8-bit sRGB channel, undoing the display transfer function.
 *
 * @param {number} channel 8-bit value in [0, 255]
 * @returns {number} Linear intensity in [0, 1]
 */
const linearise = (channel) => {
  const s = channel / 255;
  return s <= KNEE ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/**
 * Relative luminance of a hex colour.
 *
 * @param {unknown} hex `#rrggbb` or `#rgb`
 * @returns {number | null} Luminance in [0, 1], or `null` if unparseable
 */
export const relativeLuminance = (hex) => {
  const rgb = parseHex(hex);
  if (!rgb) return null;

  return (
    WEIGHTS.r * linearise(rgb.r) + WEIGHTS.g * linearise(rgb.g) + WEIGHTS.b * linearise(rgb.b)
  );
};

/**
 * Contrast ratio between two hex colours. Symmetric in its arguments, as the
 * WCAG definition orders by luminance rather than by role.
 *
 * @param {unknown} a
 * @param {unknown} b
 * @returns {number | null} Ratio in [1, 21], or `null` if either is unparseable
 */
export const contrastRatio = (a, b) => {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;

  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + FLARE) / (darker + FLARE);
};
