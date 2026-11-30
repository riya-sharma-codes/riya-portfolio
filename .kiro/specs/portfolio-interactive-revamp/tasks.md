# Implementation Plan: Portfolio Interactive Revamp

## Overview

Implementation stays in JavaScript (React 19 · Vite 6 · Tailwind v4 · Framer Motion 12) with JSDoc types, per the design's Decision 1. Sequencing favours early visible payoff: a test runner and the shared `data/` + `theme/` modules land first because everything imports them, then the P0 credibility fixes (small and independent), then the mobile deck, then the interaction layer, then the image pipeline.

Property-based tests use `fast-check` at 100 runs minimum and are attached to the pure functions in `src/lib` they verify. Test sub-tasks carry `*` and can be skipped for a faster first pass.

Baseline at the time of this revision: `npx vitest --run` → **23 files, 173 tests, all passing**.

---

## Reconciliation with the codebase

This plan was re-checked against the working tree. Corrections made to the previous revision:

- **Marked complete** — task 5 (P0 checkpoint): the full suite passes, so the checkpoint it guards is satisfied.
- **Partly landed, scope narrowed** — the desktop `aside` is already `hidden lg:… lg:block` and `MobileDeck` is already mounted under `lg:hidden` (task 6.2), but `ProjectMatrix` still renders on mobile *below* the deck, so the mobile DOM now carries two competing presentations. 6.2 keeps only that remainder.
- **Landed differently from the design, rewritten as refactors** —
  - `src/MobileDeck.jsx` exists, but as a single card with its own Framer `drag="x"` and a 40 px threshold, not the native scroll-snap container with one `IntersectionObserver` from Decision 3. Its JS drag will fight the device-frame drag in task 11.2, so 6.3 is now a replacement, not a greenfield build.
  - `src/CommandPalette.jsx` exists and is good, but it is **eagerly imported** (not code-split, contradicting R24.9), sits outside `src/surfaces/`, builds its command list in an inline `useMemo` rather than a testable `buildCommands()`, **clamps** the highlight instead of wrapping it (R14.7 unmet), never restores focus to the opener, never marks `#main` hidden, and embeds `ShortcutsHelp` instead of the separate lazy `ShortcutSheet`. Tasks 10.1–10.4 are rewritten against that reality.
- **Module complete, call sites missing** — `src/lib/analytics.js` is finished and tested (task 4.9 stands), but `EVENTS.pageView` is never emitted and selections made from `ProjectMatrix` or the deck are not tracked. New task 9.10 closes the gap.
- **Already partly delivered inside an open task** — `src/lib/sitemap.js` + `scripts/sitemap.mjs` landed under task 4.8 and are tested, but `scripts/sitemap.mjs` is wired into no npm script. Task 13.3 now covers the prerenderer plus wiring both into `build`.
- **Confirmed still outstanding** (no change) — `Screen.jsx` is still `object-cover object-top` (7.1), the viewport meta still has no `viewport-fit=cover` (7.2), `MobileTrack` is still a fixed `h-12` band (7.3), `DevicePreview` advances screenshots on an ungated `setTimeout` with no drag or tilt (11.x, 12.1), nothing imports `parseDeepLink` (13.1), there is no `<picture>`/`srcset` and no `vite-imagetools` dependency (16.x), and `Portfolio.v1.jsx.bak`, `src/images/` and the `.DS_Store` files are all still committed (18.1).
- Extra modules that landed beyond the written plan and are kept: `src/theme/contrast.js` (backs Property 4), `src/lib/shareMetadata.js` (keeps `index.html` and the prerenderer from drifting).

---

## Owner Content Tasks

These cannot be completed by writing code. The code tasks below are built to ship without them — missing imagery renders the honest `CoverArt` placeholder, `PROFILE.github` is `null` so no link is rendered rather than a guessed one, and the build check never fails on a deliberately empty `screens` array — but the gaps stay visible until these land.

- [ ] **Supply the three missing screenshots** — `crm-home.png`, `business-ops-web.png`, `ocr-web.png`. Highest-value gap: `ocr-vision` is the hackathon-winning project and currently shows no evidence at all. Drop files in `src/assets/shots/` once task 16.1 moves the pipeline there. _Requirements: 1.1_
- [ ] **Supply the resume PDF** — `RESUME.path` already resolves to `public/resume-riya-sharma-<yyyy-mm>.pdf`; the file itself is absent, so the download currently 404s. _Requirements: 5.2, 5.3_
- [ ] **Supply the GitHub profile URL** for `PROFILE.github`, which is `null` pending this. _Requirements: 5.1_
- [ ] **Supply the identity and Open Graph images** — `favicon.ico`, a 180 px `apple-touch-icon.png`, one 1200×630 site card at `public/og/site.png` under 300 KB, plus one per project at `public/og/<id>.png`. The markup referencing all of them is already in `index.html`. _Requirements: 5.4, 6.3, 6.7_
- [ ] **Confirm public reachability and the internal-tool label** for `business-ops` and `ocr-vision`, so `deployment.isPublic` and `deployment.label` state something true. The invented `ops-console.app/...` and `ocr-vision.app/...` addresses are already deleted. _Requirements: 3.1, 3.2, 3.4_

---

## Tasks

- [x] 1. Align the requirements document with path-based deep links

  - [x] 1.1 Correct the Deep_Link Glossary entry and remaining fragment wording
    - Documentation change only, no code
    - Glossary currently defines Deep_Link as a fragment (`#/aiqa`); fragments are never sent to the server, so a per-project Open Graph image is unsatisfiable with one
    - Redefine Deep_Link as a path URL (`/projects/<id>`) and reword criterion 16.1 away from "URL fragment"
    - _Requirements: 6.7, 16.1, 16.2, 16.5_

- [x] 2. Foundation — test runner and shared modules

  - [x] 2.1 Stand up the test runner
    - Add devDependencies at pinned versions: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `fast-check`
    - Add a `test` block to `vite.config.js` (`environment: "jsdom"`, `setupFiles`), create `src/test/setup.js`
    - Add scripts: `"test": "vitest --run"`, `"test:watch": "vitest"`
    - Must land before any test-bearing task — no runner exists today
    - _Requirements: 16.6, 23.2_

  - [x] 2.2 Extract content constants into `src/data/`
    - `content.js` — `PROFILE` (plus the new `github` field), `STATS`, `EXPERIENCE`, `EDUCATION`, `SKILLS`, `DISCLAIMER`
    - `projects.js` — `PROJECTS` at its current shape
    - `sections.js` — the `SECTIONS` registry that feeds `SectionLabel`, climber markers, palette navigation and sitemap generation
    - Re-point `Portfolio.jsx` imports; no behaviour change
    - _Requirements: 14.10, 18.1_

  - [x] 2.3 Extract theme tokens into `src/theme/`
    - `themes.js` — `THEMES`, `ThemeContext`, `useT`, `rgba`, `THEME_T`
    - `useThemeMode.js` — the existing `rs-portfolio-theme` localStorage hook with its try/catch fallback to dark
    - Add every new token key from the design to **both** `dark` and `light` with matching value shapes: `solidPanel`, `scrim`, `focusRing`, `coverBgHex`, `coverGrid`, `coverHeading`, `coverSub`, `coverChip`, `screenLetterbox`, `markerIdle`, `markerActive`, `cursorGlow`, `kbd`, `onAccent`
    - _Requirements: 23.1, 23.2, 23.3, 23.4_

  - [x] 2.4 Implement `src/lib/deepLink.js` and `src/lib/motion.js`
    - `serialiseDeepLink(id)`, `parseDeepLink(pathOrUrl)` → id or `null`, `absoluteDeepLink(id)`
    - `parseDeepLink` accepts a pathname, a full URL or a legacy `#/<id>` fragment, normalises one trailing slash, rejects traversal
    - `motion.js` — `EASE`, `FRAME_T`, `SCREEN_T`, `SHOT_MS`, `fadeUp`, `stagger`, `RM_FADE`
    - _Requirements: 16.5, 22.3_

  - [x] 2.5 Add `src/lib/flags.js` with `FLAGS = { terminal: false }`
    - Terminal mode was cut in design; the reserved flag keeps Requirement 21's `WHERE`-gated criteria vacuously satisfied
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7_

  - [x] 2.6 Write `scripts/check-tokens.mjs` and wire `prebuild`
    - Fail with file, line and value on literal `#rrggbb`, `rgb(` or `rgba(` in `src/**/*.jsx` outside `themes.js`; exit non-zero
    - _Requirements: 23.6_

  - [x] 2.7 Write property test for Deep_Link round trip
    - **Property 1: Deep_Link round trip**
    - **Validates: Requirements 16.5, 16.6**

  - [x] 2.8 Write property test for Deep_Link rejection
    - **Property 2: Deep_Link rejection**
    - **Validates: Requirements 16.3**

  - [x] 2.9 Write property test for theme token parity
    - **Property 3: Theme token parity** — every key present in either entry is present in both, with the same value shape
    - **Validates: Requirements 23.2**

- [x] 3. Checkpoint — foundation
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. P0 — credibility and shareability

  - [x] 4.1 Extend the Project data model
    - Add `deployment: { isPublic, label, url }`, `imagery: { status, reason }` and `og: { image, title, description }` to every record, with JSDoc typedefs
    - Set `imagery.status: "withheld"` and `screens: []` on `crm`, `business-ops` and `ocr-vision`; delete the invented URLs
    - Add `resolveImagery(project)` returning either a screenshot source or a Cover_Art descriptor with a non-empty reason
    - _Requirements: 1.1, 1.2, 3.4_

  - [x] 4.2 Make `CoverArt` theme-aware and honest
    - Replace `bg-[#070b14]`, the white text and the literal teal/indigo rgba values with `useT()` token reads
    - Render `imagery.reason` as the label so the withheld state states why
    - Colour transition matches the 500 ms `THEME_T` duration
    - _Requirements: 1.2, 2.1, 2.2, 2.3, 2.4_

  - [x] 4.3 Handle screenshot load failure explicitly
    - `onError` sets status synchronously and logs `console.warn("[screens] failed:", src)`
    - Cover_Art renders on the same commit — no timer, no async hop
    - _Requirements: 1.3, 1.4_

  - [x] 4.4 Rewrite `BrowserChrome` against `deployment`
    - Show `deployment.url` with the lock when `isPublic` is true; show `deployment.label` with no lock otherwise
    - _Requirements: 3.1, 3.2, 3.3_

  - [x] 4.5 Move the disclaimer out of the device stage into the footer
    - `DeviceStage` keeps the caption and position dots only
    - Footer renders `DISCLAIMER` once as selectable text exposed to assistive technology
    - _Requirements: 4.1, 4.2, 4.3_

  - [x] 4.6 Write `scripts/check-screens.mjs` and wire `prebuild`
    - Report every `screens[].src` with no matching file; exit non-zero listing each unresolved path
    - Never fail on a deliberately empty `screens` array
    - _Requirements: 1.5, 1.6_

  - [x] 4.7 Add the professional links to the header and contact section
    - GitHub profile link in both places, resume download resolving to the PDF on the site origin with a name-and-date filename
    - Every external anchor carries `rel="noreferrer"` and a destination-stating accessible name
    - _Requirements: 5.1, 5.2, 5.3, 5.5_

  - [x] 4.8 Add identity assets and share metadata
    - `favicon.svg` plus declared links for `favicon.ico` and the 180 px `apple-touch-icon.png` (files pending owner content)
    - `index.html`: Open Graph title/description/type/url/image, Twitter large-image card set, canonical link, JSON-LD `Person` schema, all mirrored in `src/lib/shareMetadata.js` so the static document cannot drift
    - `robots.txt` at the site root; `sitemap.xml` generated from `PROJECTS` + `SECTIONS` via `src/lib/sitemap.js` and `scripts/sitemap.mjs`
    - _Requirements: 5.4, 6.1, 6.2, 6.4, 6.5, 6.6_

  - [x] 4.9 Implement `src/lib/analytics.js`
    - `track(name, props)` over `navigator.sendBeacon`, cookie-free, no identifiers
    - `navigator.doNotTrack === "1"` short-circuits to a no-op; transport failures are swallowed and the event dropped
    - Named events: page view, project selection, palette open, resume download, tour start
    - Module only — the remaining call sites are task 9.10
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 4.10 Write property test for project record and imagery integrity
    - **Property 5: Project record and imagery integrity**
    - **Validates: Requirements 1.1, 3.4**

  - [x] 4.11 Write property test for the Device_Chrome lock biconditional
    - **Property 6: Device_Chrome lock biconditional**
    - **Validates: Requirements 3.1, 3.2, 3.3**

  - [x] 4.12 Write property test for external link safety
    - **Property 7: External link safety**
    - **Validates: Requirements 5.5**

  - [x] 4.13 Write property test for the analytics payload allowlist
    - **Property 9: Analytics payload allowlist**
    - **Validates: Requirements 7.2**

  - [x] 4.14 Write property test for token contrast floors
    - **Property 4: Token contrast floors** — backed by the extracted `src/theme/contrast.js`
    - **Validates: Requirements 2.4, 15.8, 22.7**

  - [x] 4.15 Write unit tests for the P0 failure paths
    - Console warning on image error, disclaimer rendered exactly once in the footer, resume href and filename, JSON-LD field presence, localStorage throw falling back to dark
    - _Requirements: 1.3, 4.1, 5.3, 6.5, 23.4_

- [x] 5. Checkpoint — P0 complete
  - Ensure all tests pass, ask the user if questions arise.
  - Verified: 23 test files, 173 tests, all passing.

- [x] 6. Mobile project deck

  - [x] 6.1 Extract the device cluster into `src/device/`
    - `DevicePreview.jsx` (frame sizing, `ResizeObserver`, `FRAME_T` morph), `Screen.jsx`, `CoverArt.jsx`, `Chrome.jsx` (`BrowserChrome` + `PhoneOverlays`)
    - Accept a `variant: "desktop" | "deck"` prop; no behaviour change yet
    - _Requirements: 8.2_

  - [x] 6.2 Make `ProjectMatrix` desktop-only so the mobile DOM has one presentation
    - Landed already: the preview `aside` is `hidden lg:sticky lg:top-12 lg:block …`, and `MobileDeck` is mounted inside a `lg:hidden` wrapper
    - Remaining: `ProjectMatrix` has no breakpoint gate, so below `lg` it renders underneath the deck and both drive the same `activeId` — give it `hidden lg:block` and keep the sticky two-column desktop arrangement untouched
    - _Requirements: 8.1, 8.2, 8.7_

  - [x] 6.3 Replace the deck's JS drag with a native scroll-snap container
    - `src/MobileDeck.jsx` currently renders **one** card and swaps its contents on a Framer `drag="x"` past a 40 px threshold; rewrite it as the design's container and move it to `src/surfaces/ProjectDeck.jsx`
    - `flex overflow-x-auto snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none]`, cards `w-[88vw] shrink-0 snap-center`, one card per project each carrying its own `DevicePreview variant="deck"`
    - One `IntersectionObserver` at `threshold: 0.6` sets `activeId` — no scroll listener, no drag handler
    - This is a prerequisite for 11.2, not a cosmetic change: the deck's own `drag="x"` would race the device-frame drag, which Decision 3 resolves by letting the browser arbitrate between native scroll-snap and the innermost dragging element
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [x] 6.4 Correct the deck controls so the swipe-free path is real
    - Landed already: progress bar, `n / total` fraction, dot row and `‹ ›` step buttons
    - Remaining: the dot row sits under `aria-hidden`, which hides the only control-based path to a project from assistive technology — expose the dots as labelled buttons; raise the step buttons from `h-8 w-8` (32 px) to the 44 px floor; re-point dots and steps at `scrollIntoView({ block: "nearest", inline: "center" })` once 6.3 lands
    - _Requirements: 8.5, 8.6, 10.4_

  - [x] 6.5 Correct the `ProjectMatrix` interaction hint
    - The deck hint already reads "swipe to explore →"; `ProjectMatrix` still renders `<span className="lg:hidden">tap to preview ↑</span>`, which describes an action with no visible result
    - Reduce the hint to the desktop "hover to preview →" once 6.2 makes the matrix desktop-only
    - _Requirements: 8.8_

  - [x] 6.6 Write unit tests for the deck
    - Observer-driven selection, dot and step navigation, hint text per breakpoint, one presentation mounted per breakpoint
    - _Requirements: 8.1, 8.5, 8.6, 8.8_

- [ ] 7. Screenshot fidelity, safe areas and the reclaimed climber band

  - [x] 7.1 Replace screenshot cropping with letterboxing
    - `Screen.jsx` is still `object-cover object-top`; switch to `object-contain` and set the frame background to the `screenLetterbox` token
    - Full screenshot content visible, original aspect ratio undistorted
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 7.2 Add safe-area support and coarse-pointer touch targets
    - `viewport-fit=cover` in the viewport meta tag, which currently reads `width=device-width, initial-scale=1.0`
    - A `.pinned` utility in `index.css` applying `env(safe-area-inset-*)` on all four edges, used by the climber band, the deck indicator and every overlay
    - Every interactive control at least 44 × 44 CSS px on a coarse pointer, including landscape on notched hardware
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [x] 7.3 Collapse the mobile climber band
    - `MobileTrack` is still `pointer-events-none fixed inset-x-0 top-0 z-40 h-12`; drop the idle height to a ≤4 px progress bar and expand to reveal the character for the scroll duration plus 600 ms
    - Keep `pointer-events-none` on the band so content beneath stays reachable
    - Under reduced motion, render a static progress bar with no character animation
    - _Requirements: 11.1, 11.2, 11.3, 11.4_

  - [ ] 7.4 Write unit tests for the band collapse timer and reduced-motion branch
    - _Requirements: 11.1, 11.2, 11.4_

- [ ] 8. Checkpoint — mobile experience
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Selection, overlay and keyboard infrastructure

  - [x] 9.1 Implement `useMediaFlags`
    - `prefersReducedMotion`, `pointerFine`, `isMobileViewport`; retain the `MotionConfig reducedMotion="user"` wrapper
    - _Requirements: 22.1_

  - [x] 9.2 Implement `useProjectSelection`
    - `activeId`, `activeProject`, `select(id, { commit })`, `step(delta)`, `byIndex(n)` — replaces the bare `useState(PROJECTS[0].id)` in `Portfolio.jsx`
    - Announce each change through a shared `aria-live="polite"` region; call `track(EVENTS.projectSelect)`
    - Holds the session-scoped `userTookControl` flag consumed in task 12
    - _Requirements: 7.1, 16.1, 22.6_

  - [x] 9.3 Implement `useOverlayStack`
    - One array of `{ id, restoreTo }`; the top entry owns Escape, the Tab trap and arrow handling
    - Mounting sets `aria-hidden` and `inert` on `#main`; closing returns focus to `restoreTo`
    - Error boundary around the overlay slot unmounts a throwing overlay and restores focus
    - _Requirements: 22.4, 22.5_

  - [ ] 9.4 Implement `useKeyboardLayer` with the 7-rung precedence ladder
    - Replaces the ad-hoc `window` keydown effect in `Portfolio.jsx`, which handles only `Cmd/Ctrl+K`, `t` and digits `1`–`5`, and gates text input by comparing `e.target === document.body`
    - Single capture-phase `window` keydown listener; the first handling rung stops propagation
    - Rung 0 egg buffer (never consumes) → 1 `Cmd/Ctrl+K` → 2 text-field pass-through (Escape only) → 3 top overlay → 4 tour controls, any other key exits then falls through → 5 `[data-device-preview]` arrows → 6 `→`/`j`, `←`/`k`, digits, `t`, `?`
    - _Requirements: 12.12, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 17.4_

  - [ ] 9.5 Add the skip link and apply the focus-ring token
    - Skip link as the first focusable element targeting `#main`
    - Visible focus indicator at ≥3:1 against the adjacent surface on every interactive element
    - _Requirements: 15.8, 15.9_

  - [ ] 9.6 Scroll and focus on keyboard selection
    - Keyboard selection scrolls the preview into the viewport and moves focus to the selected project heading
    - _Requirements: 15.7_

  - [ ] 9.7 Write property test for keyboard precedence
    - **Property 17: Keyboard precedence**
    - **Validates: Requirements 12.12, 15.1, 15.2, 15.6, 17.4**

  - [ ] 9.8 Write property test for project stepping bounds
    - **Property 18: Project stepping bounds**
    - **Validates: Requirements 15.1, 15.2, 15.3**

  - [ ] 9.9 Write property test for keyboard parity
    - **Property 26: Keyboard parity**
    - **Validates: Requirements 22.2**

  - [ ] 9.10 Wire the remaining analytics call sites
    - `src/lib/analytics.js` is complete and tested, but `EVENTS.pageView` is emitted nowhere and only the palette reports `projectSelect` — selections from the matrix and the deck are silent
    - Emit the page view once on mount, route every selection through `useProjectSelection` so one call site covers all presentations, and keep `EVENTS.tourStart` for task 17.1
    - _Requirements: 7.1_

- [ ] 10. Command palette and shortcut sheet

  - [x] 10.1 Extract `buildCommands()` into a pure, testable module
    - `src/CommandPalette.jsx` builds its rows in an inline `useMemo` over `PROJECTS`, `SECTIONS`, `PROFILE` and `RESUME`; lift that into `buildCommands()` so Properties 14 and 15 can quantify over it without a DOM
    - Keep the derivation (never hand-listed) and add the missing commands: GitHub profile, LinkedIn profile, start Tour_Mode, copy project link
    - Prebuild a `searchText` string per command rather than matching field by field, so the filter has one definition
    - _Requirements: 14.2, 14.10_

  - [ ] 10.2 Fold the palette into the overlay contract
    - Move the file to `src/surfaces/CommandPalette.jsx` per the design layout
    - Landed already: `role="dialog"`, `aria-modal="true"`, an `aria-label`, focus into the search field on open, Escape and backdrop close, `aria-activedescendant` on the input
    - Remaining: render through a portal; register with `useOverlayStack` so `#main` is marked hidden and focus returns to the opening control; make the highlight **wrap** at both boundaries — `ArrowDown` currently clamps at `flat.length - 1` and `ArrowUp` at 0, so R14.7 is unmet
    - _Requirements: 14.1, 14.3, 14.4, 14.5, 14.6, 14.7_

  - [ ] 10.3 Code-split the palette and prefetch it
    - The header already carries a labelled `Search (⌘K)` button — collapse it and the adjacent duplicate palette trigger into one 44 px control
    - The palette is currently a static import, so it ships in the entry chunk against R24.9: convert to `lazy()` behind the overlay slot
    - Prefetch the chunk on `requestIdleCallback` after mount so the first frame still lands within 150 ms; retry a rejected import once, then render an inline failure message inside the overlay slot
    - _Requirements: 14.8, 14.9, 24.9_

  - [ ] 10.4 Extract the lazy `ShortcutSheet`
    - The palette embeds a `ShortcutsHelp` panel reachable only from inside the palette; extract it to `src/surfaces/ShortcutSheet.jsx` as its own lazy overlay so the `?` key from rung 6 can open it directly
    - Lists every shortcut with its action using the `kbd` token; appends discovered easter eggs from the context `Set`
    - _Requirements: 15.4, 20.3_

  - [ ] 10.5 Write property test for command derivation completeness
    - **Property 14: Command derivation completeness**
    - **Validates: Requirements 14.2, 14.10**

  - [ ] 10.6 Write property test for command filter soundness and completeness
    - **Property 15: Command filter soundness and completeness**
    - **Validates: Requirements 14.3**

  - [ ] 10.7 Write property test for highlight index wrapping
    - **Property 16: Highlight index wrapping**
    - **Validates: Requirements 14.7**

  - [ ] 10.8 Write property test for the overlay contract
    - **Property 23: Overlay contract**
    - **Validates: Requirements 14.5, 14.6, 22.4, 22.5**

  - [ ] 10.9 Write property test for theme propagation across surfaces
    - **Property 24: Theme propagation across surfaces**
    - **Validates: Requirements 23.5**

  - [ ] 10.10 Write property test for Shortcut_Sheet completeness
    - **Property 20: Shortcut_Sheet completeness**
    - **Validates: Requirements 15.4, 20.3**

- [ ] 11. Playable device preview

  - [ ] 11.1 Implement the pure gesture helpers in `src/lib`
    - `settleTarget({ offset, velocity, frameWidth, index, count })` — adjacent index past 40 % width or 400 px/s, current index otherwise
    - `isTap({ travel, duration, dragged })` — true only when no drag, travel < 8 px, duration < 350 ms
    - `clampTilt`, `magnetOffset` with their declared bounds
    - _Requirements: 12.2, 12.3, 12.4_

  - [ ] 11.2 Wire drag-to-scrub with hit-test gesture arbitration
    - Framer `drag="x"`, `dragConstraints={{ left: 0, right: 0 }}`, `dragElastic={0.12}`, `dragMomentum={false}`, `touchAction: "none"` on the screen inside `DevicePreview`, which today has no pointer handling at all
    - Innermost element wins, so the browser arbitrates between the deck's native scroll-snap and the frame drag with no JS threshold race — depends on 6.3 having removed the deck's own drag
    - `onDragEnd` settles through `settleTarget`
    - _Requirements: 12.1, 12.2, 12.3_

  - [ ] 11.3 Build the lazy `Lightbox` zoomed view
    - Opened by a tap guarded on `draggedRef`; dismissed by Escape, the close control or a downward swipe
    - Goes through `useOverlayStack` for the dialog contract
    - _Requirements: 12.4, 12.5_

  - [ ] 11.4 Add hold-to-rotate on fine pointers
    - `useMotionValue` pair → `rotateX/rotateY` clamped to ±14°, `perspective: 900`
    - Release springs home within 400 ms (`stiffness: 220, damping: 26`); suppressed while dragging
    - _Requirements: 12.6, 12.7_

  - [ ] 11.5 Add device-orientation parallax behind an explicit opt-in
    - "Enable tilt" control on touch devices, since iOS requires a user gesture for `requestPermission`; parallax clamped to ±8°
    - Denied or unavailable leaves the frame at rest with every other preview interaction live
    - _Requirements: 12.8, 12.9_

  - [ ] 11.6 Add keyboard screenshot controls and the reduced-motion branch
    - Real prev/next buttons in the caption row at 44 px; Left/Right handled by rung 5 when focus is within `[data-device-preview]`
    - Under reduced motion, change screenshots by cross-fade with drag, tilt and momentum not wired up at all
    - _Requirements: 12.10, 12.11, 12.12_

  - [ ] 11.7 Write property test for the screenshot settle decision
    - **Property 10: Screenshot settle decision**
    - **Validates: Requirements 12.2, 12.3**

  - [ ] 11.8 Write property test for tap and drag disambiguation
    - **Property 11: Tap and drag disambiguation**
    - **Validates: Requirements 12.4**

  - [ ] 11.9 Write property test for clamped pointer displacement
    - **Property 12: Clamped pointer displacement**
    - **Validates: Requirements 12.6, 12.8, 19.2, 19.3**

  - [ ] 11.10 Write property test for the reduced-motion transition bound
    - **Property 25: Reduced-motion transition bound**
    - **Validates: Requirements 22.3**

- [ ] 12. Visitor-controlled carousel

  - [ ] 12.1 Gate auto-advance on `shouldAutoAdvance`
    - `DevicePreview` advances on a bare `setTimeout(…, SHOT_MS)` that respects nothing; replace the condition with `!userTookControl && isIntersecting && !document.hidden && !prefersReducedMotion`
    - First drag, tap, button press or arrow key sets `userTookControl` in the selection context, so it is session-scoped and survives project switches
    - _Requirements: 13.1, 13.2, 13.3, 13.4_

  - [ ] 12.2 Render the pause control while auto-advance is live
    - _Requirements: 13.5_

  - [ ] 12.3 Write property test for the auto-advance gate
    - **Property 13: Auto-advance gate**
    - **Validates: Requirements 13.1, 13.2, 13.3, 13.4**

- [ ] 13. Path-based routing, prerender and per-project share metadata

  - [ ] 13.1 Wire path URLs into selection
    - `src/lib/deepLink.js` is implemented and property-tested but imported by no component, so the URL never changes
    - `commit: false` (hover, focus, deck scroll) → `replaceState`; `commit: true` (click, palette, keyboard, tour) → `pushState`, so hover never floods history
    - `popstate` resolves `location.pathname` through `parseDeepLink`; boot reads the path in the lazy `useState` initialiser so the right project is selected before first paint
    - Unknown path → first project plus `replaceState("/")`
    - _Requirements: 16.1, 16.2, 16.3, 16.4_

  - [ ] 13.2 Add the copy-link control
    - Writes the absolute Deep_Link to the clipboard; on rejection reveals the URL as selectable text, mirroring the existing `mailto:` fallback
    - _Requirements: 16.7, 16.8_

  - [ ] 13.3 Write `scripts/prerender.mjs` and wire both build scripts
    - Emit `dist/projects/<id>/index.html` per project with that project's `<title>`, description, `og:*`, `twitter:*`, canonical and JSON-LD, reusing `src/lib/shareMetadata.js` so the values cannot drift from `index.html`
    - Sitemap generation already exists in `src/lib/sitemap.js` + `scripts/sitemap.mjs` but runs from no npm script — append both it and the prerenderer to `build` after `vite build`
    - _Requirements: 6.1, 6.2, 6.4, 6.6, 6.7_

  - [ ] 13.4 Add `vercel.json`
    - `cleanUrls` plus a catch-all rewrite to `/index.html`; the filesystem check runs first, so prerendered paths win and unknown paths fall back to the SPA shell
    - _Requirements: 16.2_

  - [ ] 13.5 Write property test for history entry growth
    - **Property 19: History entry growth**
    - **Validates: Requirements 16.1**

  - [ ] 13.6 Write property test for prerender completeness
    - **Property 8: Prerender completeness**
    - **Validates: Requirements 6.1, 6.2, 6.4, 6.7**

- [ ] 14. Climber as a navigation element

  - [ ] 14.1 Build `ClimberNav` section markers
    - `<nav aria-label="Page sections">` sibling with one button per `SECTIONS` entry, positioned along the existing rail at that section's scroll offset, measured once per resize
    - Activating a marker smooth-scrolls to the section; character sprites stay `aria-hidden`
    - Under reduced motion the markers render as plain static controls with no character movement
    - `pointer-events-auto` on markers only; every section stays reachable through page scroll and the palette
    - _Requirements: 18.1, 18.2, 18.4, 18.5, 18.6, 18.7_

  - [ ] 14.2 Write property test for section and project reachability
    - **Property 22: Section and project reachability**
    - **Validates: Requirements 8.6, 18.1, 18.2, 18.7**

- [ ] 15. Checkpoint — interaction layer
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 16. Image pipeline and performance

  - [ ] 16.1 Add `vite-imagetools` and move screenshots into `src/assets/shots/`
    - Shared directive `?w=320;640;1280&format=avif;webp;jpg&as=picture`
    - Screenshots leave `public/images` so they pass through the plugin and get hashed filenames; `scripts/check-screens.mjs` resolves against the new location
    - _Requirements: 24.1, 24.2_

  - [ ] 16.2 Render `<picture>` with srcset, sizes and intrinsic dimensions
    - `Screen.jsx` renders a bare `<img src>` with no dimensions today; replace with AVIF → WebP → JPEG `<source>` order, `srcset`/`sizes`, `width`/`height` from imagetools metadata, `fetchpriority="high"` on the first visible screenshot
    - Intrinsic dimensions hold CLS at or below 0.1
    - _Requirements: 24.2, 24.3, 24.7_

  - [ ] 16.3 Narrow preloading and add hover intent
    - Replace the eager preload of every screen of the active project with the first screen of the selected project and its immediate neighbours
    - Debounce hover-driven selection so a pointer sweep across the matrix does not trigger a preload per row
    - _Requirements: 24.4, 24.5_

  - [ ] 16.4 Make font loading non-blocking and verify chunk budgets
    - `index.html` still loads a blocking Google Fonts stylesheet with seven faces; drop to three (Inter 400/600, JetBrains Mono 400), self-hosted or non-blocking with `font-display: swap` — the main LCP lever
    - Confirm the palette, lightbox and shortcut sheet emit as separate chunks and the entry chunk stays at or below 220 KB compressed
    - _Requirements: 24.6, 24.8, 24.9_

  - [ ] 16.5 Write property test for image output completeness
    - **Property 28: Image output completeness**
    - **Validates: Requirements 24.1, 24.2, 24.3**

  - [ ] 16.6 Write property test for the preload neighbourhood
    - **Property 29: Preload neighbourhood**
    - **Validates: Requirements 24.5**

- [ ] 17. Optional experience polish
  - Everything in this task is polish rather than correctness. Skipping the whole task still leaves a coherent, shippable portfolio.

  - [ ] 17.1 Build Tour Mode
    - Advances through every project in array order with a dwell of at least 6 s, caption and progress indicator, pause/next/previous/exit controls
    - Scroll, a preview drag or any non-tour key exits with the current project kept selected; the final project exits to the contact section
    - Emits `EVENTS.tourStart`; cross-fade without scroll animation under reduced motion
    - _Requirements: 7.1, 17.1, 17.2, 17.3, 17.4, 17.5, 17.6_

  - [ ] 17.2 Write property test for the tour schedule
    - **Property 21: Tour schedule**
    - **Validates: Requirements 17.1**

  - [ ] 17.3 Add the tactility layer
    - One rAF-throttled `pointermove` listener writing `--mx`/`--my` for the backdrop highlight; magnetic buttons and card tilt use `useMotionValue` + `transform` only, so the work stays compositor-only
    - Gated on `pointerFine && !prefersReducedMotion`; `navigator.vibrate?.(8)` on touch selection
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6_

  - [ ] 17.4 Add the easter eggs
    - Konami sequence → a ≤3 s confetti burst capped at 2 Hz flash rate; typing `hire` → scrolls to contact with the email action ringed
    - Discovered eggs recorded in a context `Set` and surfaced in the Shortcut_Sheet; static reward states under reduced motion
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5_

  - [ ] 17.5 Write property test for the easter-egg sequence matcher
    - **Property 27: Easter-egg sequence matcher**
    - **Validates: Requirements 20.1, 20.2**

  - [ ] 17.6 Add the climber character reaction animation
    - Activating the character plays a reaction lasting no longer than 1.5 s
    - _Requirements: 18.3_

  - [ ] 17.7 Add the automated post-build performance check
    - Assert entry chunk ≤ 220 KB compressed, lazy chunks emitted separately, and image bytes before first contentful paint ≤ 500 KB
    - LCP and frame-rate targets stay a documented pre-release checklist item — they need a real browser profile, not a unit test
    - _Requirements: 24.4, 24.6, 24.7, 24.8_

- [ ] 18. Repo hygiene — deletions

  - [ ] 18.1 Delete the dead files
    - **This task deletes files. Confirm with the user before it runs.**
    - `src/Portfolio.v1.jsx.bak`, the unused `src/images/` directory (superseded by `src/assets/shots/`), and the committed `.DS_Store` files at the repo root, in `src/` and in `src/images/`
    - Add `.DS_Store` to `.gitignore`
    - Run only after task 16.1 has moved the live screenshots, so nothing deleted is still referenced
    - _Requirements: 24.4_

- [ ] 19. Final checkpoint
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked `*` are optional. The required set alone delivers the P0 credibility fixes, the mobile deck, screenshot fidelity, safe areas, the keyboard and command layer, the playable preview, routing with per-project link previews, climber navigation and the image pipeline.
- Task 18.1 deletes files and is held to the end behind an explicit confirmation.
- Two criterion references in the original request did not resolve against the requirements document: Requirement 18 criterion 6 is reduced-motion static markers rather than drag-to-scrub, so it stays in the required climber task (14.1) and the optional polish is the character reaction animation (17.6); Requirement 24 has nine criteria, so the automated performance check (17.7) is mapped to 24.4, 24.6, 24.7 and 24.8.
- Requirement 21 (terminal mode) was cut in design. Task 2.5 is its entire footprint.
- Tasks 6.3, 6.4, 10.1, 10.2, 10.3 and 10.4 are refactors of code that already landed, not greenfield work — each lists what exists before what is left, so the remaining scope is visible without re-reading the files.
- Each property-based test runs at least 100 iterations with `fast-check` and carries a comment naming its design property, for example `// Feature: portfolio-interactive-revamp, Property 1: Deep_Link round trip`.
- Integration checks that cannot be automated (real-device swipe and drag, notched landscape layout, Lighthouse on throttled 4G, frame rate during the tactility layer, palette first frame within 150 ms) stay a pre-release checklist per the design's testing strategy.

## Task Dependency Graph

Completed leaf tasks are omitted; the waves schedule the remaining work only. Tasks that write the same file are never placed in the same wave — `Portfolio.jsx`, `DevicePreview.jsx`, the deck file and the palette file each appear at most once per wave.

```json
{
  "waves": [
    { "id": 0, "tasks": ["6.2", "7.1", "7.2"] },
    { "id": 1, "tasks": ["6.3", "9.1"] },
    { "id": 2, "tasks": ["6.4", "7.3", "9.2"] },
    { "id": 3, "tasks": ["6.5", "6.6", "9.3"] },
    { "id": 4, "tasks": ["7.4", "9.4", "10.1"] },
    { "id": 5, "tasks": ["9.5", "10.2", "11.1"] },
    { "id": 6, "tasks": ["9.6", "10.4", "11.2"] },
    { "id": 7, "tasks": ["9.7", "9.8", "10.3", "11.3"] },
    { "id": 8, "tasks": ["9.9", "10.5", "10.6", "10.7", "11.4"] },
    { "id": 9, "tasks": ["9.10", "10.8", "10.9", "11.5"] },
    { "id": 10, "tasks": ["10.10", "11.6", "13.1"] },
    { "id": 11, "tasks": ["11.7", "11.8", "11.9", "11.10", "13.2"] },
    { "id": 12, "tasks": ["12.1", "14.1"] },
    { "id": 13, "tasks": ["12.2", "13.3", "14.2"] },
    { "id": 14, "tasks": ["12.3", "13.4", "13.5"] },
    { "id": 15, "tasks": ["13.6", "16.1"] },
    { "id": 16, "tasks": ["16.2"] },
    { "id": 17, "tasks": ["16.3"] },
    { "id": 18, "tasks": ["16.4", "16.5"] },
    { "id": 19, "tasks": ["16.6", "17.1"] },
    { "id": 20, "tasks": ["17.2", "17.3"] },
    { "id": 21, "tasks": ["17.4"] },
    { "id": 22, "tasks": ["17.5", "17.6"] },
    { "id": 23, "tasks": ["17.7"] },
    { "id": 24, "tasks": ["18.1"] }
  ]
}
```
