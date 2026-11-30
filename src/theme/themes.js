/**
 * Theme store — the single place in the app allowed to hold a literal colour.
 *
 * `scripts/check-tokens.mjs` fails the build on literal hex or `rgb(`/`rgba(`
 * values anywhere in `src/**\/*.jsx`, so every new surface must resolve colour
 * through `useT()` and every value must be named here (R23.1, R23.2, R23.6).
 *
 * Both entries carry the same key set with the same value shape per key, so a
 * theme switch can never leave a surface reading `undefined`.
 *
 * Value shapes:
 *   - class      Tailwind utility string, applied via `className`
 *   - hex        `#rrggbb`, applied via `style`
 *   - rgb triple `"r,g,b"`, composed with `rgba(triple, alpha)`
 *   - rgba       full `rgba(r,g,b,a)` string, applied via `style`
 *   - number     raw alpha used in a computed gradient
 *
 * Contrast pairs held to R22.7 (text ≥ 4.5:1, non-text indicators ≥ 3:1), in
 * both entries:
 *   - `coverHeading`, `coverSub`  on `coverBgHex`
 *   - `onAccent`                  on `accent`
 *   - `focusRing`                 on `pageHex`
 *   - `markerIdle`, `markerActive` on `pageHex`
 *
 * The climber markers are opaque hex rather than translucent fills precisely
 * because a low-alpha fill cannot reach the 3:1 indicator floor.
 *
 * `chromeDot*` and the `phone*` / `chassisShadowRgb` group carry the same value
 * in both entries on purpose: the browser frame quotes macOS window controls and
 * the device frame depicts physical hardware, neither of which changes hue with
 * the system appearance. They are named for their function rather than their hue
 * so the token read stays meaningful, and they live here rather than inline so
 * the literal-colour guard has nothing left to report in `src/device/`.
 *
 * The phone skin gradient is held as four hex stops (`phoneSkinHi` → `Rim`) and
 * composed in `DevicePreview`, so every token stays one of the shapes above.
 *
 * `figureHair` is likewise identical in both entries: it is the climber's own
 * colour, not a surface that should follow the appearance.
 */
import { createContext, useContext } from "react";

/** Shared colour transition, matched to the 500 ms budget in R23.5. */
export const THEME_T = "transition-colors duration-500 ease-in-out";

export const THEMES = {
  dark: {
    pageHex: "#030712",
    canvas: "bg-[#030712]",
    panel: "bg-[#0b0f19]/80 backdrop-blur-md",
    solidPanel: "bg-[#0b0f19]",
    scrim: "rgba(3,7,18,0.72)",
    border: "border-[#1f2937]/50",
    borderHex: "#1f2937",
    heading: "text-slate-100",
    sub: "text-slate-400",
    muted: "text-slate-500",
    accent: "#14b8a6",
    accentRgb: "20,184,166",
    onAccent: "#042f2e",
    indigo: "#6366f1",
    indigoRgb: "99,102,241",
    focusRing: "#2dd4bf",
    chip: "bg-white/[0.03] text-slate-300",
    hover: "hover:bg-white/[0.025]",
    cta: "bg-slate-100 text-slate-900 hover:bg-white",
    ghost: "text-slate-200 hover:bg-white/[0.04]",
    kbd: "border-[#1f2937] bg-white/[0.06] text-slate-200",
    gridLine: "rgba(148,163,184,0.055)",
    glowAlpha: 0.14,
    cursorGlow: "rgba(20,184,166,0.16)",
    chromeBg: "bg-[#0b0f19]",
    addressBg: "bg-white/[0.04]",
    chromeDotClose: "#ff5f57",
    chromeDotMinimise: "#febc2e",
    chromeDotZoom: "#28c840",
    phoneSkinHi: "#3b3e46",
    phoneSkinMid: "#1b1d22",
    phoneSkinLow: "#0e0f12",
    phoneSkinRim: "#2d3037",
    phoneButton: "#2a2d34",
    phoneEdgeRgb: "255,255,255",
    phoneWellRgb: "0,0,0",
    chassisShadowRgb: "2,6,23",
    phoneStatusShadowRgb: "0,0,0",
    screenHex: "#0b0f19",
    screenLetterbox: "#090d16",
    coverBgHex: "#070b14",
    coverGrid: "rgba(148,163,184,0.09)",
    coverHeading: "#e2e8f0",
    coverSub: "#94a3b8",
    coverChip: "bg-white/[0.06] text-slate-300",
    skeletonBase: "bg-[#0e1422]",
    skeletonBlock: "bg-white/[0.06]",
    shimmer: "rgba(255,255,255,0.06)",
    rope: "rgba(148,163,184,0.16)",
    ropeDash: "rgba(148,163,184,0.26)",
    markerIdle: "#64748b",
    markerActive: "#5eead4",
    figure: "#e2e8f0",
    figureHair: "#fb7185",
    figureEye: "#0f172a",
    peakFill: "#1e293b",
    peakStroke: "rgba(148,163,184,0.22)",
    track: "bg-slate-900",
    transparent: "rgba(0,0,0,0)",
    paletteShadow: "rgba(0,0,0,0.6)",
    paletteGlassFrom: "rgba(11,15,25,0.97)",
    paletteGlassTo: "rgba(3,7,18,0.98)",
  },
  light: {
    pageHex: "#f8fafc",
    canvas: "bg-[#f8fafc]",
    panel: "bg-white/80 backdrop-blur-md",
    solidPanel: "bg-white",
    scrim: "rgba(15,23,42,0.45)",
    border: "border-[#e2e8f0]",
    borderHex: "#e2e8f0",
    heading: "text-slate-900",
    sub: "text-slate-600",
    muted: "text-slate-400",
    accent: "#0d9488",
    accentRgb: "13,148,136",
    onAccent: "#011a16",
    indigo: "#4f46e5",
    indigoRgb: "79,70,229",
    focusRing: "#0f766e",
    chip: "bg-slate-900/[0.035] text-slate-700",
    hover: "hover:bg-slate-900/[0.02]",
    cta: "bg-slate-900 text-white hover:bg-slate-800",
    ghost: "text-slate-700 hover:bg-slate-900/[0.035]",
    kbd: "border-[#e2e8f0] bg-slate-100 text-slate-700",
    gridLine: "rgba(15,23,42,0.045)",
    glowAlpha: 0.1,
    cursorGlow: "rgba(13,148,136,0.1)",
    chromeBg: "bg-white",
    addressBg: "bg-slate-100",
    chromeDotClose: "#ff5f57",
    chromeDotMinimise: "#febc2e",
    chromeDotZoom: "#28c840",
    phoneSkinHi: "#3b3e46",
    phoneSkinMid: "#1b1d22",
    phoneSkinLow: "#0e0f12",
    phoneSkinRim: "#2d3037",
    phoneButton: "#2a2d34",
    phoneEdgeRgb: "255,255,255",
    phoneWellRgb: "0,0,0",
    chassisShadowRgb: "2,6,23",
    phoneStatusShadowRgb: "0,0,0",
    screenHex: "#f1f5f9",
    screenLetterbox: "#e8edf4",
    coverBgHex: "#eef2f7",
    coverGrid: "rgba(15,23,42,0.07)",
    coverHeading: "#0f172a",
    coverSub: "#475569",
    coverChip: "bg-slate-900/[0.05] text-slate-600",
    skeletonBase: "bg-slate-100",
    skeletonBlock: "bg-slate-200/90",
    shimmer: "rgba(255,255,255,0.75)",
    rope: "rgba(15,23,42,0.12)",
    ropeDash: "rgba(15,23,42,0.22)",
    markerIdle: "#64748b",
    markerActive: "#0f766e",
    figure: "#334155",
    figureHair: "#fb7185",
    figureEye: "#f8fafc",
    peakFill: "#cbd5e1",
    peakStroke: "rgba(15,23,42,0.18)",
    track: "bg-slate-200",
    transparent: "rgba(0,0,0,0)",
    paletteShadow: "rgba(0,0,0,0.6)",
    paletteGlassFrom: "rgba(255,255,255,0.97)",
    paletteGlassTo: "rgba(248,250,252,0.98)",
  },
};

/** @typedef {"dark" | "light"} ThemeMode */
/** @typedef {typeof THEMES.dark} ThemeTokens */

export const ThemeContext = createContext(THEMES.dark);

/**
 * Read the active token set. The only sanctioned colour source for components.
 *
 * @returns {ThemeTokens}
 */
export const useT = () => useContext(ThemeContext);

/**
 * Compose an `rgba()` string from an `"r,g,b"` token and an alpha.
 *
 * @param {string} rgb Comma-separated RGB triple, e.g. a `*Rgb` token
 * @param {number} a   Alpha in [0, 1]
 * @returns {string}
 */
export const rgba = (rgb, a) => `rgba(${rgb},${a})`;
