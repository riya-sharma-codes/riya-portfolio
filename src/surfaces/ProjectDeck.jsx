/**
 * ProjectDeck — the mobile presentation of Project_Records (below `lg`).
 *
 * This is a native scroll-snap container, not a JS-driven carousel. One card
 * per project sits in a horizontally scrolling flex row with
 * `snap-x snap-mandatory`, so the browser owns momentum, settling and the
 * keyboard/AT semantics (R8.3, R8.4) with no scroll listener and no frame cost.
 *
 * Selection follows the scroll through a single `IntersectionObserver` at
 * `threshold: 0.6`: whichever card is 60% visible becomes `activeId`. There is
 * deliberately no `drag="x"` here — Decision 3 arbitrates the nested horizontal
 * gestures by hit test, letting the innermost dragging element (the device
 * frame, task 11.2) win while the deck itself scrolls natively. A JS drag on
 * the deck would race that frame drag, which is why task 6.3 removed it.
 *
 * The preview lives *inside* each card, so a swipe or tap always changes
 * something under the thumb (R8.1, R8.2). Controls (progress bar, `n / total`,
 * dot row, step buttons) give a swipe-free path to every project (R8.6);
 * task 6.4 refines their AT exposure and tap-target sizing.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Monitor, Smartphone } from "lucide-react";

import { PROJECTS } from "../data/projects";
import { THEME_T, rgba, useT } from "../theme/themes";
import { DevicePreview } from "../device/DevicePreview";

/* ─── Thin progress bar at top ───────────────────────────────────────────────── */

/**
 * @param {Object} props
 * @param {number} props.index  Zero-based active card index
 * @param {number} props.total
 */
function DeckProgressBar({ index, total }) {
  const t = useT();
  const progress = (index + 1) / total;
  return (
    <div
      className={`relative h-[3px] w-full overflow-hidden rounded-full ${THEME_T}`}
      style={{ background: rgba(t.accentRgb, 0.12) }}
    >
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full"
        animate={{ width: `${progress * 100}%` }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        style={{
          background: `linear-gradient(90deg, ${t.accent}, ${t.indigo})`,
          boxShadow: `0 0 8px ${rgba(t.accentRgb, 0.7)}`,
        }}
      />
    </div>
  );
}

/* ─── Dot indicator ──────────────────────────────────────────────────────────── */

/**
 * The dot row is the control-based, swipe-free path to every project (R8.6), so
 * each dot is a real labelled `<button>` reachable by assistive technology — not
 * an `aria-hidden` decoration. The visible dot is a small inner span; the button
 * itself carries a 44 px coarse-pointer hit area via the global rule in
 * `index.css` (R10.4), with the inner span kept visually compact.
 *
 * @param {Object} props
 * @param {number} props.index
 * @param {number} props.total
 * @param {(i: number) => void} props.onSelect
 */
function DeckDots({ index, total, onSelect }) {
  const t = useT();
  return (
    <div className="flex items-center" role="tablist" aria-label="Go to project">
      {Array.from({ length: total }, (_, i) => {
        const current = i === index;
        const project = PROJECTS[i];
        return (
          <button
            key={project.id}
            type="button"
            role="tab"
            aria-selected={current}
            aria-label={`Go to project ${i + 1}: ${project.title}`}
            onClick={() => onSelect(i)}
            className="grid place-items-center px-1.5 py-2"
          >
            <span
              aria-hidden
              className="block rounded-full transition-all duration-300"
              style={{
                width: current ? 20 : 6,
                height: 6,
                background: current ? t.accent : rgba(t.accentRgb, 0.25),
                boxShadow: current ? `0 0 8px ${rgba(t.accentRgb, 0.6)}` : "none",
              }}
            />
          </button>
        );
      })}
    </div>
  );
}

/* ─── Single deck card ────────────────────────────────────────────────────────── */

/**
 * @param {Object} props
 * @param {import("../data/projects").Project} props.project
 * @param {boolean} props.isActive
 * @param {(node: HTMLElement | null) => void} props.registerCard  Observer registration
 */
function DeckCard({ project, isActive, registerCard }) {
  const t = useT();
  const TypeIcon = project.type === "web" ? Monitor : Smartphone;

  return (
    <div
      ref={registerCard}
      data-project-id={project.id}
      className="w-[88vw] shrink-0 snap-center"
    >
      <motion.div
        className="relative flex h-full w-full flex-col items-center gap-5 rounded-2xl border px-4 pb-5 pt-4"
        style={{
          borderColor: isActive ? rgba(t.accentRgb, 0.35) : rgba(t.accentRgb, 0.1),
          background: isActive
            ? `linear-gradient(160deg, ${rgba(t.accentRgb, 0.06)}, ${rgba(t.indigoRgb, 0.04)} 60%, transparent)`
            : rgba(t.accentRgb, 0.02),
          boxShadow: isActive
            ? `0 0 0 1px ${rgba(t.accentRgb, 0.12)}, 0 24px 60px -20px ${rgba(t.accentRgb, 0.35)}`
            : "none",
        }}
        animate={{ scale: isActive ? 1 : 0.96, opacity: isActive ? 1 : 0.6 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
      >
        {/* Device preview — each card carries its own frame (R8.1) */}
        <div className="w-full max-w-[240px]">
          <DevicePreview project={project} variant="deck" />
        </div>

        {/* Project info */}
        <div className="w-full space-y-2 text-center">
          <div className="flex items-center justify-center gap-2">
            <TypeIcon className="h-3.5 w-3.5 shrink-0" style={{ color: t.accent }} />
            <h3 className={`text-sm font-semibold tracking-tight ${t.heading} ${THEME_T}`}>
              {project.title}
            </h3>
          </div>
          <p className={`font-mono text-[10px] uppercase tracking-[0.14em] ${t.muted} ${THEME_T}`}>
            {project.subtitle}
          </p>
          {/* Tech chips — top 3 only on mobile to keep it tidy */}
          <div className="flex flex-wrap justify-center gap-1.5 pt-1">
            {project.tech.slice(0, 3).map((tech) => (
              <span
                key={tech}
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${t.border} ${t.chip} ${THEME_T}`}
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ─── ProjectDeck ────────────────────────────────────────────────────────────── */

/**
 * @param {Object} props
 * @param {string} props.activeId  Current selection, shared with every presentation
 * @param {(id: string) => void} props.onSelect
 * @param {string} [props.className]  Breakpoint gate, e.g. `lg:hidden`
 */
export function ProjectDeck({ activeId, onSelect, className = "" }) {
  const t = useT();
  const total = PROJECTS.length;

  const activeIndex = Math.max(0, PROJECTS.findIndex((p) => p.id === activeId));

  const scrollerRef = useRef(null);
  // Map of project id → card element, filled by each card's ref callback.
  const cardsRef = useRef(new Map());

  /** Scroll a card to the centre without a swipe — the control-based path (R8.6). */
  const scrollToIndex = useCallback((i) => {
    const clamped = Math.max(0, Math.min(total - 1, i));
    const node = cardsRef.current.get(PROJECTS[clamped].id);
    node?.scrollIntoView({ block: "nearest", inline: "center" });
    // Settle selection immediately for environments without a live observer
    // (jsdom, reduced-motion instant scroll); the observer confirms on scroll.
    onSelect(PROJECTS[clamped].id);
  }, [total, onSelect]);

  /* ── One IntersectionObserver drives selection off scroll position (R8.4). ── */
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const id = entry.target.getAttribute("data-project-id");
            if (id && id !== activeId) onSelect(id);
          }
        }
      },
      { root, threshold: 0.6 },
    );

    cardsRef.current.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [activeId, onSelect]);

  const prev = () => scrollToIndex(activeIndex - 1);
  const next = () => scrollToIndex(activeIndex + 1);

  return (
    <section aria-label="Project deck — swipe to explore" className={className}>
      {/* ── Top progress bar ── */}
      <div className="mb-4">
        <DeckProgressBar index={activeIndex} total={total} />
      </div>

      {/* ── Label ── */}
      <div className="mb-3 flex items-center justify-between">
        <span className={`font-mono text-[10px] uppercase tracking-widest ${t.muted} ${THEME_T}`}>
          Selected work
        </span>
        <span className={`font-mono text-[10px] ${t.muted} ${THEME_T}`}>
          swipe to explore →
        </span>
      </div>

      {/* ── Scroll-snap deck ── */}
      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto overscroll-x-contain snap-x snap-mandatory [scrollbar-width:none]"
      >
        {PROJECTS.map((project) => (
          <DeckCard
            key={project.id}
            project={project}
            isActive={project.id === activeId}
            registerCard={(node) => {
              if (node) cardsRef.current.set(project.id, node);
              else cardsRef.current.delete(project.id);
            }}
          />
        ))}
      </div>

      {/* ── Bottom controls ── */}
      <div className="mt-4 flex items-center justify-between">
        <DeckDots index={activeIndex} total={total} onSelect={scrollToIndex} />

        <div className="flex items-center gap-3">
          <span className={`font-mono text-[11px] ${t.muted} ${THEME_T}`}>
            <span style={{ color: t.accent }}>{activeIndex + 1}</span>
            <span className="opacity-40"> / </span>
            {total}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={prev}
              disabled={activeIndex === 0}
              aria-label="Previous project"
              className={`grid h-11 w-11 place-items-center rounded-full border disabled:opacity-30 ${t.border} ${t.ghost} ${THEME_T}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              disabled={activeIndex === total - 1}
              aria-label="Next project"
              className={`grid h-11 w-11 place-items-center rounded-full border disabled:opacity-30 ${t.border} ${t.ghost} ${THEME_T}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Hint caption ── */}
      <p className={`mt-2 text-center font-mono text-[10px] ${t.muted} ${THEME_T}`}>
        drag screens · tap to zoom · 44px tap targets
      </p>
    </section>
  );
}
