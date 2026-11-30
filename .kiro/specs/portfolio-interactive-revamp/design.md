# Design Document

## Overview

This design turns a single-file 1723-line portfolio into an interactive, mobile-first product without a framework migration. It keeps React 19 + Vite 6 + Tailwind v4 + Framer Motion 12 in JavaScript, and adds exactly four new capabilities: a mobile project deck, a gesture-driven device preview, a keyboard/command layer, and path-based deep links with per-project link previews.

### Decisions taken up front

| # | Decision | Rationale |
|---|---|---|
| 1 | Extract data, theme tokens, the device cluster and every new surface into modules; leave the remaining existing components in `Portfolio.jsx`. Stay in JavaScript with JSDoc types. | The spec defers a full split and a TS migration. But new modules need `useT()` and `PROJECTS`, which would import from `Portfolio.jsx` and create a cycle. Extracting only the shared leaves breaks the cycle at minimum cost. |
| 2 | Mobile = **full-bleed swipeable case-study deck** with the preview *inside* each card. | Removes the broken cross-element coordination entirely instead of patching it, and is the only option that delivers a distinctive mobile interaction rather than a shrunken desktop one. |
| 3 | Gesture arbitration by **hit test, innermost wins**: deck is a native scroll-snap container, device frame is a Framer `drag="x"` with `touch-action: none`. | The browser arbitrates, so there is no JS threshold race between nested horizontal drags. |
| 4 | Routing = **path URLs `/projects/<id>` + a post-build prerender script** emitting one static HTML file per project, with a Vercel catch-all rewrite for the SPA. | Per-project Open Graph tags (R6.7) must reach crawlers, which fragments cannot do. A prerender script is ~40 lines and needs no framework. |
| 5 | One `useKeyboardLayer` hook owns every key press with an explicit precedence ladder. | Four requirements claim overlapping keys; a single resolver is the only way to keep precedence auditable. |
| 6 | Image pipeline = **`vite-imagetools`** at build time (AVIF/WebP/JPEG × 320/640/1280 + intrinsic dimensions). | Host-agnostic, static output, no runtime dependency on Vercel Image Optimization. |
| 7 | **Terminal mode (R21) is cut.** A reserved `FLAGS.terminal = false` constant keeps its `WHERE`-gated criteria vacuously satisfied. | The Command_Palette already serves the developer-tool need. A second command interpreter is duplicate surface area for no additional requirement coverage. |

### Deviation requiring requirements confirmation

The Glossary defines Deep_Link as a URL **fragment** (`#/aiqa`) and R16.1 says "update the browser URL fragment". Fragments are never transmitted to the server, so R6.7 (per-project Open Graph image) is unsatisfiable with a fragment. This design uses path-based deep links (`/projects/aiqa`) instead. R16's behaviour is otherwise unchanged. I can return to the requirements document to update the Deep_Link definition if you prefer the wording aligned before implementation.

A second, smaller tension: Out of Scope defers "lint, test and CI tooling setup", but R16.6 states an explicit round-trip property and R23.2/R23.6 require token checks. This design adds **only** Vitest + fast-check and two plain Node check scripts. No ESLint, no CI pipeline.

---

## Architecture

```mermaid
graph TD
  subgraph shell["Portfolio.jsx — page shell"]
    TP[ThemeProvider · useThemeMode]
    SEL[SelectionProvider · useProjectSelection]
    OVL[OverlayProvider · useOverlayStack]
    KBD[useKeyboardLayer]
  end

  subgraph data["src/data"]
    CONTENT[content.js<br/>PROFILE · STATS · EXPERIENCE<br/>EDUCATION · SKILLS · DISCLAIMER]
    PROJ[projects.js<br/>PROJECTS]
    SECT[sections.js<br/>SECTIONS registry]
  end

  subgraph lib["src/lib"]
    DL[deepLink.js<br/>serialise · parse]
    AN[analytics.js]
    MO[motion.js]
    FL[flags.js]
  end

  subgraph theme["src/theme"]
    TH[themes.js<br/>THEMES · useT · rgba]
  end

  subgraph device["src/device"]
    DS[DevicePreview.jsx]
    SCR[Screen.jsx · picture/srcset]
    CA[CoverArt.jsx]
    CHR[BrowserChrome · PhoneOverlays]
  end

  subgraph surfaces["src/surfaces (lazy where marked)"]
    DECK[ProjectDeck.jsx — mobile]
    MATRIX[ProjectMatrix — stays in shell]
    CP["CommandPalette.jsx (lazy)"]
    SS["ShortcutSheet.jsx (lazy)"]
    LB["Lightbox.jsx (lazy)"]
    TOUR[TourMode.jsx]
    CLIMB[ClimberNav.jsx — section markers]
  end

  subgraph build["scripts + config"]
    PRE[prerender.mjs]
    CHK1[check-screens.mjs]
    CHK2[check-tokens.mjs]
    VC[vercel.json]
  end

  SEL --> DL
  SEL --> AN
  SEL --> PROJ
  KBD --> SEL
  KBD --> OVL
  OVL --> CP
  OVL --> SS
  OVL --> LB
  DECK --> DS
  MATRIX --> SEL
  DECK --> SEL
  DS --> SCR
  SCR --> CA
  DS --> CHR
  TOUR --> SEL
  CLIMB --> SECT
  CP --> CONTENT
  CP --> PROJ
  CP --> SECT
  TP --> TH
  PRE --> PROJ
  CHK1 --> PROJ
  CHK2 --> TH
```

### File layout

```
src/
  Portfolio.jsx            page shell + Header, StatCard, ProjectItem, ProjectMatrix,
                           ExperienceSection, SkillGrid, ContactPanel, Footer, Backdrop,
                           ScrollClimber/DesktopRail/MobileTrack, figure sprites
  data/
    content.js             PROFILE, STATS, EXPERIENCE, EDUCATION, SKILLS, DISCLAIMER
    projects.js            PROJECTS (extended shape — see Data Models)
    sections.js            SECTIONS registry (labels, ids, order)
  theme/
    themes.js              THEMES, ThemeContext, useT, rgba, THEME_T
    useThemeMode.js        localStorage `rs-portfolio-theme`
  lib/
    deepLink.js            pure serialise/parse — property-tested
    motion.js              EASE, FRAME_T, SCREEN_T, SHOT_MS, fadeUp, stagger, RM_FADE
    analytics.js           track(), DNT guard, sendBeacon
    flags.js               FLAGS = { terminal: false }
  hooks/
    useKeyboardLayer.js    single window keydown resolver
    useProjectSelection.js activeId + URL + history + live region + analytics
    useOverlayStack.js     overlay ids, focus trap/restore
    useMediaFlags.js       prefersReducedMotion, pointerFine, isMobileViewport
    useEasterEggs.js       key ring buffer, discovered Set
  device/
    DevicePreview.jsx      frame sizing, drag/settle, tilt, carousel control
    Screen.jsx             <picture> + srcset + load status
    CoverArt.jsx           theme-aware confidentiality placeholder
    Chrome.jsx             BrowserChrome + PhoneOverlays
  surfaces/
    ProjectDeck.jsx        mobile scroll-snap deck
    CommandPalette.jsx     lazy
    ShortcutSheet.jsx      lazy
    Lightbox.jsx           lazy
    TourMode.jsx
    ClimberNav.jsx         section markers + character hit area
scripts/
  prerender.mjs            dist/projects/<id>/index.html with per-project meta
  check-screens.mjs        R1.5 / R1.6
  check-tokens.mjs         R23.6
public/
  resume-riya-sharma-2025-05.pdf, favicon.ico, favicon.svg, apple-touch-icon.png,
  robots.txt, sitemap.xml, og/<id>.png, images/<id>-*.jpg
vercel.json
```

`npm run build` becomes `node scripts/check-screens.mjs && node scripts/check-tokens.mjs && vite build && node scripts/prerender.mjs`.

### Layout and DOM order fix (R8)

The root cause is the `aside` sitting second in DOM order. The fix removes the mobile `aside` entirely rather than reordering it:

```jsx
<main className="... lg:grid-cols-12">
  <div className="lg:col-span-7 lg:row-start-1"><Header /></div>

  {/* desktop only — no longer exists in the mobile DOM */}
  <aside className="hidden lg:sticky lg:top-12 lg:block lg:col-span-5 lg:col-start-8 lg:row-span-5 lg:row-start-1">
    <DevicePreview project={activeProject} />
  </aside>

  <section id="work" className="lg:col-span-7 lg:row-start-2">
    <ProjectDeck className="lg:hidden" />     {/* preview lives inside each card */}
    <ProjectMatrix className="hidden lg:block" />
  </section>
  ...
</main>
```

Desktop keeps the sticky two-column arrangement untouched (R8.7). Mobile gets one card per project, each carrying its own `DevicePreview`, so a tap or swipe always changes something inside the element under the thumb (R8.1). The hint text is rendered per presentation: "swipe to explore →" in the deck, "hover to preview →" at `lg` (R8.8).

### Project deck mechanics

- Container: `flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] overscroll-x-contain`, each card `w-[88vw] shrink-0 snap-center`. Scroll-snap mandatory guarantees settling on exactly one record (R8.4) with native momentum, free keyboard/AT semantics and no JS frame cost.
- Position read: `IntersectionObserver` with `threshold: 0.6` on the cards sets `activeId` — one observer, no scroll listener.
- Indicator: `n / total` plus a dot row (R8.5). Dots are buttons calling `scrollIntoView({ block: "nearest", inline: "center" })`, which is the swipe-free path to every project (R8.6), alongside `‹ ›` step buttons.

---

## Components and Interfaces

### `useProjectSelection()` — single source of truth for selection

```js
/**
 * @returns {{
 *   activeId: string,
 *   activeProject: Project,
 *   select: (id: string, opts?: { commit?: boolean }) => void,
 *   step: (delta: number) => void,
 *   byIndex: (oneBasedIndex: number) => void,
 * }}
 */
```

- `commit: false` (hover, focus, deck scroll) → `history.replaceState`. `commit: true` (click, palette, keyboard, tour) → `history.pushState`. This satisfies R16.1 and R16.4 without flooding history on hover.
- Listens to `popstate` and resolves `location.pathname` through `parseDeepLink`.
- Boot: reads `location.pathname` during the lazy `useState` initialiser, so the correct project is selected before first paint (R16.2). Invalid path → first project + `replaceState("/")` (R16.3).
- Announces each change into a shared `aria-live="polite"` region (R22.6) and calls `track("project_select", { id })` (R7.1).

### `DevicePreview`

```js
/** @param {{ project: Project, variant: "desktop" | "deck" }} props */
```

Keeps the existing sizing maths (phone `min(w, 300) × 2.07`, web `min(w, 620) × 0.66`, `ResizeObserver` in `useLayoutEffect`) and the `FRAME_T` morph. Added behaviour:

| Interaction | Implementation |
|---|---|
| Horizontal drag of the screen (R12.1–12.3) | Framer `drag="x"`, `dragConstraints={{ left: 0, right: 0 }}`, `dragElastic={0.12}`, `dragMomentum={false}`, `style={{ touchAction: "none" }}`. On `onDragEnd`, settle to the adjacent screenshot when `abs(offset.x) > 0.4 * frameWidth \|\| abs(velocity.x) > 400`, else spring back. |
| Tap to zoom (R12.4) | `onTap` guarded by a `draggedRef` set in `onDragStart` and cleared on the next frame after `onDragEnd`. Travel under 8 px and under 350 ms counts as a tap. Opens the lazy `Lightbox`. |
| Hold-to-rotate (R12.6–12.7) | Only when `pointerFine`. `useMotionValue` pair → `rotateX/rotateY` clamped to ±14°, `perspective: 900`. Release springs home in ≤400 ms (`stiffness: 220, damping: 26`). Suppressed while `draggedRef` is set. |
| Device-orientation parallax (R12.8–12.9) | Lazily requested behind an explicit "enable tilt" control on touch devices (iOS requires a user gesture for `requestPermission`). Denied or unavailable → resting orientation, every other interaction untouched. |
| Keyboard (R12.11–12.12) | Real `‹ ›` buttons in the caption row, 44 px targets, plus Left/Right handled by the keyboard layer when focus is within `[data-device-preview]`. |
| Reduced motion (R12.10) | `prefersReducedMotion` → cross-fade only; drag, tilt and momentum are not wired up at all. |

Carousel control (R13): auto-advance runs only while `!userTookControl && isIntersecting && !document.hidden && !prefersReducedMotion`. The first drag, tap, button press or arrow key sets `userTookControl` in the selection context, so it is session-scoped and survives project switches (R13.1). A pause button is rendered while auto-advance is live (R13.5).

Screenshot fidelity (R9): `object-contain` inside the frame, with the frame background set to the new `screenLetterbox` token so the unfilled area reads as deliberate letterboxing.

### `CommandPalette` (lazy)

`role="dialog" aria-modal="true"`, rendered in a portal. Commands are derived, not hand-listed (R14.10): `SECTIONS` → navigate, `PROJECTS` → select (searchable over title, subtitle and `tech`), plus theme, copy email, resume, GitHub, LinkedIn, tour, shortcuts. Filtering is a case-insensitive substring match over a prebuilt `searchText` string per command. Opens on `Cmd/Ctrl+K` and from a visible search button in the header (R14.8) — the button is the only touch-device entry point. First frame inside 150 ms is met by prefetching the chunk on `requestIdleCallback` after mount while still code-splitting it (R24.9). Up/Down wrap, Enter executes and closes, Escape closes and restores focus — all via `useOverlayStack`.

### `useOverlayStack()`

One array of `{ id, restoreTo }`. The top entry owns Escape, the Tab trap and arrow handling. Mounting any overlay sets `aria-hidden="true"` and `inert` on `#main`. On close, focus returns to `restoreTo` (R22.4–22.5). All four overlay surfaces (palette, shortcut sheet, lightbox, and terminal if ever flagged on) go through it, so the dialog contract is implemented once.

### `useKeyboardLayer()` — precedence ladder

A single `window` `keydown` listener in the capture phase. The first rung that handles the event stops propagation; the easter-egg buffer always observes.

| Rung | Condition | Handles |
|---|---|---|
| 0 | Always | Append to the easter-egg ring buffer (last 10 keys); never consumes |
| 1 | `Cmd/Ctrl+K` | Toggle Command_Palette — wins everywhere, including inside text inputs |
| 2 | Target is `input`, `textarea`, `[contenteditable]` or `[data-keyboard-passthrough]` | Only Escape; every other key passes through (R15.6) |
| 3 | An overlay is open | Escape / Tab / Up / Down / Enter go to the top overlay |
| 4 | Tour_Mode is active | Tour controls act; any other key exits the tour, then falls through to rung 5 (R17.4) |
| 5 | Focus is within `[data-device-preview]` | Left / Right step screenshots (R12.12) |
| 6 | Otherwise | `→`/`j` next project, `←`/`k` previous, `1`–`5` by index, `t` theme, `?` shortcut sheet |

Rung 5 before rung 6 means the arrows affect whatever the visitor is actually focused on. Selection through rung 6 scrolls the preview into view and moves focus to the selected project heading (R15.7).

### `ClimberNav` (R18)

The character sprites stay `aria-hidden` (R18.5). A new sibling `<nav aria-label="Page sections">` renders one button per `SECTIONS` entry, positioned along the existing rail at that section's scroll offset measured once per resize. Activating a marker smooth-scrolls to the section (R18.2); activating the character plays a ≤1.5 s wave (R18.3). Under reduced motion the markers render as plain static controls (R18.6). The mobile band shrinks to `h-1` idle, expanding to `h-12` for the scroll duration plus 600 ms, `pointer-events-none` on the band and `pointer-events-auto` on the markers only (R11).

### Smaller additions

- **Header actions**: GitHub link, resume download, palette search button, theme toggle. All 44 px minimum on coarse pointers (R10.4), all external links `rel="noreferrer"` with destination-stating accessible names (R5.5).
- **Footer**: hosts `DISCLAIMER` as selectable text (R4), moved out of `DevicePreview`.
- **Skip link**: first focusable element, targets `#main` (R15.9).
- **Safe areas** (R10): `viewport-fit=cover` in `index.html`; a `.pinned` utility in `index.css` applying `env(safe-area-inset-*)` on all four edges, used by the climber band, the deck indicator and every overlay.
- **Tactility** (R19): one `pointermove` listener on `document`, rAF-throttled, writing two CSS custom properties (`--mx`, `--my`) consumed by the backdrop highlight. Magnetic buttons and card tilt use `useMotionValue` + `transform` only (no layout properties), so compositor-only work holds 55 fps. The whole layer is gated on `pointerFine && !prefersReducedMotion`. Haptics: `navigator.vibrate?.(8)` on touch selection.
- **Easter eggs** (R20): Konami → a ≤3 s confetti burst at 2 Hz maximum flash rate; typing `hire` → scrolls to contact and rings the email action. Discovered eggs are appended to the Shortcut_Sheet from a `Set` in context.

---

## Data Models

### `Project` (extends the existing `PROJECTS` entries)

```js
/**
 * @typedef {Object} Deployment
 * @property {boolean} isPublic   Explicit reachability — never inferred from `url` (R3.4)
 * @property {string}  label      Shown in BrowserChrome, e.g. "Internal tool · SAS Techstudio"
 * @property {?string} url        Absolute URL when isPublic, otherwise null
 *
 * @typedef {Object} Imagery
 * @property {"available"|"withheld"} status
 * @property {?string} reason     Required when status is "withheld" (R1.2)
 *
 * @typedef {Object} Screen
 * @property {object} source      vite-imagetools import: { avif, webp, jpg, src, w, h }
 * @property {string} alt
 *
 * @typedef {Object} Project
 * @property {string} id
 * @property {string} title
 * @property {string} subtitle
 * @property {"mobile"|"web"} type
 * @property {Function} icon
 * @property {string} [badge]
 * @property {string} description
 * @property {string[]} highlights
 * @property {string[]} tech
 * @property {Deployment} deployment
 * @property {Imagery} imagery
 * @property {Screen[]} screens
 * @property {{ image: string, title: string, description: string }} og
 */
```

Example of the three evidence-less records:

```js
{
  id: "ocr-vision",
  deployment: { isPublic: false, label: "Internal tool · SAS Techstudio", url: null },
  imagery: { status: "withheld", reason: "Screens withheld for client confidentiality" },
  screens: [],
  og: { image: "/og/ocr-vision.png", title: "AI Vision & OCR Platform — Riya Sharma", description: "..." },
}
```

`screens: []` or an image load failure both route to `CoverArt`, which now renders `imagery.reason` as its label. `BrowserChrome` renders `deployment.label` and omits the lock when `isPublic` is false (R3.1–3.3). The invented `ops-console.app/...` and `ocr-vision.app/...` strings are deleted.

### `SECTIONS`

```js
export const SECTIONS = [
  { id: "profile",    index: "01", label: "Profile" },
  { id: "work",       index: "02", label: "Production Systems" },
  { id: "experience", index: "03", label: "Experience" },
  { id: "skills",     index: "04", label: "Technical Stack" },
  { id: "contact",    index: "05", label: "Contact" },
];
```

One registry feeds `SectionLabel`, `ClimberNav` markers, Command_Palette navigation and `sitemap.xml` generation.

### Deep links

```js
// src/lib/deepLink.js — pure, no DOM
export const serialiseDeepLink = (id) => `/projects/${id}`;
export const parseDeepLink = (pathOrUrl) => string | null;   // null when no project matches
export const absoluteDeepLink = (id) => `${SITE_ORIGIN}/projects/${id}`;
```

`parseDeepLink` accepts a pathname, a full URL or a legacy `#/<id>` fragment (so older shared links still land), normalises a single trailing slash, and returns a known project id or `null`. These two functions are the round-trip pair in R16.5–16.6.

### New `THEMES` token keys

Added to **both** `dark` and `light` with matching value shapes (R23.2):

| Key | Shape | Used by |
|---|---|---|
| `solidPanel` | class | Opaque overlay surfaces (palette, sheet) |
| `scrim` | rgba string | Overlay backdrops |
| `focusRing` | hex | ≥3:1 focus indicator (R15.8) |
| `coverBgHex`, `coverGrid`, `coverHeading`, `coverSub`, `coverChip` | hex / rgba / class | Theme-aware `CoverArt` (R2) |
| `screenLetterbox` | hex | Letterbox fill behind `object-contain` (R9.2) |
| `markerIdle`, `markerActive` | rgba / hex | Climber section markers (R18) |
| `cursorGlow` | rgba string | Pointer highlight (R19.1) |
| `kbd` | class | Key-cap chips in the Shortcut_Sheet |
| `onAccent` | hex | Text drawn on an accent fill, ≥4.5:1 both themes |

Every new component resolves colour through `useT()` only; `check-tokens.mjs` enforces this by failing the build on literal `#rrggbb` or `rgb(`/`rgba(` values in `src/**/*.jsx` outside `themes.js` (R23.6).

### Routing, prerender and share metadata

- **Client**: `history.pushState` / `replaceState` + `popstate`, resolved through `parseDeepLink`.
- **Build**: `scripts/prerender.mjs` reads `dist/index.html` and writes `dist/projects/<id>/index.html` for each project, replacing `<title>`, description, `og:*`, `twitter:*`, `canonical` and the JSON-LD block. The root `index.html` carries the generic card, the Person schema and the favicon set. The script also emits `sitemap.xml` from `PROJECTS` + `SECTIONS`.
- **Vercel** (`vercel.json`):

```json
{
  "cleanUrls": true,
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Vercel checks the filesystem before applying rewrites, so `/projects/aiqa` serves the prerendered file and anything unknown falls back to the SPA shell.

### Image pipeline

`vite-imagetools` with a shared import directive:

```js
import aiqaIntro from "../assets/shots/aiqa-intro.jpg?w=320;640;1280&format=avif;webp;jpg&as=picture";
```

`Screen.jsx` renders `<picture>` with AVIF → WebP → JPEG `<source>` elements, `srcset`/`sizes`, and `width`/`height` from imagetools metadata so CLS stays at 0 (R24.2–24.3, R24.7). Screenshots move from `public/images` to `src/assets/shots` so they pass through the plugin and get hashed filenames. Preloading is narrowed from "every screen of the active project" to "the first screen of the selected project and of its immediate neighbours" (R24.5). `src/images` (8 MB unused), `Portfolio.v1.jsx.bak` and the committed `.DS_Store` files are deleted. The blocking Google Fonts stylesheet drops to three faces (Inter 400/600, JetBrains Mono 400) loaded non-blocking with `font-display: swap`, which is the main lever on LCP (R24.6).

The three missing screenshots (`crm-home`, `business-ops-web`, `ocr-web`) are a **content task for the owner**. Until files land, those records carry `imagery.status: "withheld"` and render the honest `CoverArt` placeholder; `check-screens.mjs` fails the build only on a path that is declared but unresolvable, never on a deliberately empty `screens` array.

### Analytics

`track(name, props)` posts JSON via `navigator.sendBeacon` to a Vercel Analytics custom event endpoint. No cookies, no identifiers, no IP persistence. `navigator.doNotTrack === "1"` short-circuits to a no-op (R7.4). Failures are swallowed and the event dropped (R7.3).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Each property below is backed by one property-based test. The pure functions they quantify over are deliberately extracted into `src/lib` so they can be tested without a DOM.

### Property 1: Deep_Link round trip

*For any* project identifier, parsing its serialised Deep_Link returns that identifier, and *for any* valid Deep_Link string, serialising its parsed identifier returns the original string.

**Validates: Requirements 16.5, 16.6**

### Property 2: Deep_Link rejection

*For any* string that is not the Deep_Link of a known project, `parseDeepLink` returns `null`, and the application resolves that result to the first project with the URL replaced rather than pushed.

**Validates: Requirements 16.3**

### Property 3: Theme token parity

*For any* key present in either the dark or the light entry of `THEMES`, the key is present in both entries and both values share the same shape — Tailwind class string, hex colour, or comma-separated RGB triple.

**Validates: Requirements 23.2**

### Property 4: Token contrast floors

*For all* theme modes, every declared text-on-surface token pair reaches a contrast ratio of at least 4.5:1, and every declared indicator-on-surface pair reaches at least 3:1.

**Validates: Requirements 2.4, 15.8, 22.7**

### Property 5: Project record and imagery integrity

*For any* Project_Record, `deployment.isPublic` is a boolean, `url` is null whenever it is false, and `resolveImagery(project)` returns either a screenshot source or a Cover_Art descriptor carrying a non-empty reason — never neither and never both.

**Validates: Requirements 1.1, 3.4**

### Property 6: Device_Chrome lock biconditional

*For any* Project_Record, the rendered Device_Chrome shows the lock indicator and a URL if and only if `deployment.isPublic` is true, and otherwise shows `deployment.label` with no lock.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 7: External link safety

*For all* anchors rendered by the application whose href is off-origin, the anchor carries `rel` containing `noreferrer` and has a non-empty accessible name.

**Validates: Requirements 5.5**

### Property 8: Prerender completeness

*For any* Project_Record, the build emits a document at that project's Deep_Link path whose Open Graph title, description, type, URL and image, Twitter card tags and canonical link all resolve to that project.

**Validates: Requirements 6.1, 6.2, 6.4, 6.7**

### Property 9: Analytics payload allowlist

*For all* events the application emits, every payload key is within the declared allowlist and no payload value contains the email address, a cookie value or a free-form identifier.

**Validates: Requirements 7.2**

### Property 10: Screenshot settle decision

*For any* drag offset, release velocity, frame width, current index and screen count, `settleTarget` returns an adjacent in-range index when the offset exceeds 40 percent of the frame width or the velocity exceeds 400 px/s, and returns the current index otherwise.

**Validates: Requirements 12.2, 12.3**

### Property 11: Tap and drag disambiguation

*For any* pointer travel distance, press duration and drag flag, `isTap` is true if and only if no drag occurred, travel is under 8 pixels and duration is under 350 milliseconds.

**Validates: Requirements 12.4**

### Property 12: Clamped pointer displacement

*For any* pointer or device-orientation input, the derived transform stays within its declared bound — 14 degrees for pointer-hold rotation, 8 degrees for orientation parallax, 4 pixels for magnetic translation, 4 degrees for card tilt — and is exactly zero beyond the 60-pixel magnet radius.

**Validates: Requirements 12.6, 12.8, 19.2, 19.3**

### Property 13: Auto-advance gate

*For any* combination of visitor-control, viewport-intersection, tab-visibility and reduced-motion states, `shouldAutoAdvance` is true only when the visitor has not taken control, the preview intersects the viewport, the tab is visible and reduced motion is off; and once the visitor has taken control it stays false for every later state, including across a project change.

**Validates: Requirements 13.1, 13.2, 13.3, 13.4**

### Property 14: Command derivation completeness

*For any* section in `SECTIONS` and *any* Project_Record, `buildCommands()` yields a command that navigates to that section or selects that project respectively.

**Validates: Requirements 14.2, 14.10**

### Property 15: Command filter soundness and completeness

*For any* query string and command list, every command returned by the filter contains the query as a case-insensitive substring of its searchable text, and no command containing that substring is omitted.

**Validates: Requirements 14.3**

### Property 16: Highlight index wrapping

*For any* command list length and *any* sequence of Up and Down key presses, the highlight index stays within range and wraps from the last entry to the first and from the first to the last.

**Validates: Requirements 14.7**

### Property 17: Keyboard precedence

*For any* key event and *any* combination of focus context, open-overlay state and tour state, `resolveKey` returns the handler from the highest applicable rung of the precedence ladder — and returns a pass-through for every single-character key while focus is inside a text field or the Command_Palette.

**Validates: Requirements 12.12, 15.1, 15.2, 15.6, 17.4**

### Property 18: Project stepping bounds

*For any* project count, current index and step delta, the next index is within range and wraps at both ends; and *for any* digit key, selection occurs if and only if the digit is between 1 and the project count.

**Validates: Requirements 15.1, 15.2, 15.3**

### Property 19: History entry growth

*For any* sequence of selections, the number of added history entries equals the number of selections made with `commit: true`, and the active project after the sequence is the last selection regardless of commit mode.

**Validates: Requirements 16.1**

### Property 20: Shortcut_Sheet completeness

*For any* entry in the shortcut registry the sheet renders its key and a non-empty action label, and *for any* subset of discovered easter eggs the sheet lists exactly that subset.

**Validates: Requirements 15.4, 20.3**

### Property 21: Tour schedule

*For any* project list, the Tour_Mode schedule visits every project exactly once in array order with a dwell of at least 6000 milliseconds, and terminates at the contact section.

**Validates: Requirements 17.1**

### Property 22: Section and project reachability

*For any* section there is a Climber marker and a Command_Palette command that scrolls to it, and *for any* Project_Record there is a control in the active presentation that selects it without requiring a swipe.

**Validates: Requirements 8.6, 18.1, 18.2, 18.7**

### Property 23: Overlay contract

*For any* overlay surface, opening it yields a node with a dialog role and a non-empty accessible name, confines Tab focus to its own contents, marks the main region hidden from assistive technology, and on close returns focus to the control that opened it.

**Validates: Requirements 14.5, 14.6, 22.4, 22.5**

### Property 24: Theme propagation across surfaces

*For any* overlay surface, toggling the theme while that surface is open causes it to render values from the newly active token set.

**Validates: Requirements 23.5**

### Property 25: Reduced-motion transition bound

*For any* animated state change in the reduced-motion branch, the transition animates opacity only and lasts no longer than 200 milliseconds, or applies immediately.

**Validates: Requirements 22.3**

### Property 26: Keyboard parity

*For any* action in the action registry that is reachable through a pointer gesture, a keyboard route to the same action exists.

**Validates: Requirements 22.2**

### Property 27: Easter-egg sequence matcher

*For any* stream of key tokens, the matcher fires for a given easter egg if and only if the stream ends with that egg's trigger sequence.

**Validates: Requirements 20.1, 20.2**

### Property 28: Image output completeness

*For any* screenshot, the build emits AVIF, WebP and JPEG sources at 320, 640 and 1280 pixel widths, declares all three widths in `srcset`, and exposes non-zero intrinsic width and height to the rendered element.

**Validates: Requirements 24.1, 24.2, 24.3**

### Property 29: Preload neighbourhood

*For any* project list and active index, the preload set is exactly the selected project plus its existing immediate neighbours — never a non-adjacent project and never an out-of-range index.

**Validates: Requirements 24.5**

---

## Error Handling

| Failure | Handling | Requirement |
|---|---|---|
| Screenshot request fails | `onError` sets status synchronously, `console.warn("[screens] failed:", src)`, Cover_Art renders on the same commit with no timer or async hop | 1.3, 1.4 |
| Project declares no screenshots | `resolveImagery` returns the Cover_Art branch with `imagery.reason`; not an error path | 1.1, 1.2 |
| `localStorage` throws on read or write | Fall back to the dark theme and continue rendering; the existing try/catch in `useThemeMode` is retained | 23.4 |
| Clipboard `writeText` rejects | Reveal the absolute Deep_Link as selectable text next to the control, mirroring the existing `mailto:` fallback in `EmailActions` | 16.8 |
| `DeviceOrientationEvent.requestPermission` denied or absent | Leave the frame at its resting transform; drag, tap-to-zoom and keyboard controls stay live | 12.9 |
| Analytics transport unavailable or throws | `try { navigator.sendBeacon(...) } catch {}`; the event is dropped and never retried or queued | 7.3 |
| Do Not Track enabled | `track()` returns immediately; no transport is constructed | 7.4 |
| Lazy chunk import rejects | Retry once, then render an inline "couldn't load this panel" message inside the overlay slot; keyboard shortcuts for the underlying actions remain available | 24.9 |
| Unknown URL path | `parseDeepLink` returns null → select the first project and `replaceState` to `/` | 16.3 |
| Declared screenshot path missing at build | `check-screens.mjs` prints every unresolved path and exits 1 | 1.5, 1.6 |
| Literal colour in component markup | `check-tokens.mjs` prints file, line and value and exits 1 | 23.6 |
| An overlay surface throws during render | An error boundary around the overlay slot unmounts it, restores focus and leaves the page interactive | 22.4 |

---

## Testing Strategy

No test runner exists today. **Add Vitest** (matching the Vite toolchain) with `jsdom`, `@testing-library/react`, `@testing-library/user-event` and **`fast-check`** for the property tests. Scripts: `"test": "vitest --run"`, `"test:watch": "vitest"`. The two build-time check scripts are plain Node and run from `prebuild`. No ESLint and no CI pipeline — Out of Scope defers that tooling, and nothing in this design requires it.

### Dual approach

Property tests cover universal rules over inputs; unit tests cover concrete behaviour and failure paths. Both are needed — the properties would not catch a missing `aria-live` region, and the unit tests would not catch a parser that accepts `/projects/../etc`.

### Property tests

- Every property-based test runs a **minimum of 100 iterations** (`fc.assert(..., { numRuns: 100 })`).
- Each test is tagged with a comment naming its design property:
  `// Feature: portfolio-interactive-revamp, Property 1: Deep_Link round trip`
- One property-based test per property in the Correctness Properties section — no more, no fewer.
- `fast-check` is the only PBT library; nothing is hand-rolled.
- Generators: project ids from the real `PROJECTS` array plus `fc.string()` for the rejection property; `fc.record` for synthetic Project shapes; `fc.float` for pointer offsets and velocities; `fc.array(fc.constantFrom(...keys))` for key streams.
- Properties 1–3, 5, 10–13, 15–19, 21, 25, 27 and 29 run against pure functions with no DOM. Properties 4, 8 and 28 run against `THEMES` and build output. Properties 6, 7, 14, 20, 22–24, 26 render through Testing Library.

### Unit tests

Kept deliberately thin — the properties carry input coverage. Unit tests cover the specific examples and edge cases the prework classified as such: console warning on image error, disclaimer rendering once in the footer, resume href and filename, JSON-LD field presence, `Cmd/Ctrl+K` focusing the palette input, `t` toggling the theme, `popstate` restoring the prior project, tour terminal state, the four reduced-motion branches, the climber band collapse timer, and each failure path in the Error Handling table.

### Integration and measured checks

Not unit-testable; run as a documented pre-release checklist rather than automated CI:

- Deck swipe advancing by exactly one record, and snap settling (R8.3, R8.4) — real browser, real touch.
- Device drag following the pointer and the release spring (R12.1, R12.7).
- Touch-target geometry at a coarse pointer (R10.4) and notched landscape layout (R10.3).
- Screenshot aspect fidelity across the real screenshot set (R9.3).
- Lighthouse on throttled 4G with 4× CPU: LCP ≤ 2.5 s, CLS ≤ 0.1, image bytes before FCP ≤ 500 KB (R24.4, R24.6, R24.7).
- Post-build size assertions: entry chunk ≤ 220 KB compressed, lazy chunks emitted separately (R24.8, R24.9).
- Frame rate during the tactility layer (R19.6) via a browser performance profile.
- Command_Palette first frame within 150 ms (R14.9).

### Manual accessibility pass

- VoiceOver on Safari/iOS and NVDA on Windows: skip link, section landmarks, climber marker nav list, project selection announcements, each overlay's name and focus behaviour.
- Keyboard-only traversal of every action in the action registry, confirming Property 26 holds in practice.
- `prefers-reduced-motion: reduce` enabled at the OS level for a full page pass.
- Both themes checked against the contrast floors with a browser contrast tool, as a cross-check on Property 4.

WCAG conformance beyond these checks needs expert review and testing with real assistive technology; the automated coverage here verifies the structural contracts, not full conformance.
