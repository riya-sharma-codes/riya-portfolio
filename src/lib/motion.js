/**
 * Motion tokens — the single source for easing, durations and shared variants,
 * so every surface animates on the same curve and a timing change lands in one
 * place. Durations are in seconds, matching Framer Motion's transition shape.
 */

/** Shared easing curve: fast out, long settle. */
export const EASE = [0.22, 1, 0.36, 1];

/** Device frame morph between the phone and browser shapes. */
export const FRAME_T = { duration: 0.75, ease: [0.65, 0, 0.35, 1] };

/** Screenshot swap: spring on scale, plain fade on opacity. */
export const SCREEN_T = {
  scale: { type: "spring", stiffness: 260, damping: 26, mass: 0.9 },
  opacity: { duration: 0.45, ease: EASE },
};

/** Dwell per screenshot while the preview carousel auto-advances, in ms. */
export const SHOT_MS = 3200;

/** Entrance variant for content blocks, driven by a `stagger` parent. */
export const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

/** Parent variant that cascades `fadeUp` across its children. */
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } };

/**
 * Reduced-motion transition (R22.3).
 *
 * Under `prefers-reduced-motion: reduce` every animated state change becomes an
 * opacity-only transition, capped at 200 ms. Held at 180 ms so the cap survives
 * a future tweak, and linear because an ease curve on a fade this short reads as
 * a stutter rather than a curve. Apply with an opacity-only `animate` — any
 * transform under this transition would defeat the point.
 */
export const RM_FADE = { duration: 0.18, ease: "linear" };
