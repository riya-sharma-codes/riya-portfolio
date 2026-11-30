/**
 * Riya Sharma — Portfolio
 * React · Tailwind CSS (v3 or v4) · Framer Motion · lucide-react
 *
 * Self-contained: theming is driven by the token sets in `theme/themes.js`, so
 * no Tailwind config or dark-mode variant setup is required. Screenshots are
 * read from /public/images — drop a file at a project's `screens[].src` path
 * and it replaces that project's cover art automatically.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  Copy,
  FileDown,
  Mail,
  MapPin,
  Monitor,
  Moon,
  Search,
  Smartphone,
  Sun,
} from "lucide-react";
import { DISCLAIMER, EDUCATION, EXPERIENCE, PROFILE, RESUME, SKILLS, STATS } from "./data/content";
import { PROJECTS } from "./data/projects";
import { section } from "./data/sections";
import { EVENTS, track } from "./lib/analytics";
import { EASE, fadeUp, stagger } from "./lib/motion";
import { THEME_T, THEMES, ThemeContext, rgba, useT } from "./theme/themes";
import { useThemeMode } from "./theme/useThemeMode";
import { useProjectSelection } from "./hooks/useProjectSelection";
import { useKeyboardLayer } from "./hooks/useKeyboardLayer";
import { useMediaFlags } from "./hooks/useMediaFlags";
import { DevicePreview } from "./device/DevicePreview";
import { CommandPalette } from "./CommandPalette";
import { ProjectDeck } from "./surfaces/ProjectDeck";

import { GitHubMark, LinkedInMark } from "./BrandMarks";
export { CoverArt } from "./device/CoverArt";
export { LOAD_FAILED_REASON, Screen } from "./device/Screen";
export { BrowserChrome, LOCK_TEST_ID } from "./device/Chrome";

/* ────────────────────────────────────────────────────────────────────────── */
/* Hooks & primitives                                                        */
/* ────────────────────────────────────────────────────────────────────────── */

function SectionLabel({ index, title, hint }) {
  const t = useT();
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 className="flex items-baseline gap-3">
        <span className={`font-mono text-[11px] ${THEME_T}`} style={{ color: t.accent }}>
          {index}
        </span>
        <span className={`text-[13px] font-semibold uppercase tracking-[0.18em] ${t.heading} ${THEME_T}`}>{title}</span>
      </h2>
      {hint && <span className={`font-mono text-[11px] ${t.muted} ${THEME_T}`}>{hint}</span>}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Header                                                                    */
/* ────────────────────────────────────────────────────────────────────────── */

function ThemeToggle({ mode, onToggle }) {
  const t = useT();
  const dark = mode === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={onToggle}
      className={`relative flex h-8 w-[60px] shrink-0 cursor-pointer items-center rounded-full border p-1 outline-none focus-visible:ring-2 ${t.border} ${t.panel} ${THEME_T}`}
      style={{ "--tw-ring-color": rgba(t.accentRgb, 0.5) }}
    >
      <Sun className={`absolute left-2 h-3.5 w-3.5 ${t.muted} ${THEME_T}`} aria-hidden />
      <Moon className={`absolute right-2 h-3.5 w-3.5 ${t.muted} ${THEME_T}`} aria-hidden />
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={`relative z-10 grid h-6 w-6 place-items-center rounded-full shadow-md ${dark ? "ml-auto" : ""}`}
        style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.indigo})`, boxShadow: `0 0 14px ${rgba(t.accentRgb, 0.45)}` }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={mode}
            initial={{ rotate: -120, scale: 0.4, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 120, scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="grid place-items-center text-white"
          >
            {dark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </button>
  );
}

/** Shared class list for the outline pill actions beside the email button. */
const ghostPill = (t) =>
  `group inline-flex items-center gap-2.5 rounded-full border px-5 py-3 text-sm font-medium ${t.border} ${t.panel} ${t.ghost} ${THEME_T}`;

/**
 * GitHub profile action, rendered in both the header and the contact section
 * because `EmailActions` hosts it (R5.1).
 *
 * Returns nothing while `PROFILE.github` is null — the same choice
 * `shareMetadata.personSchema` makes for its `sameAs` array. A guessed URL would
 * publish a broken credibility claim, and a dead control reads worse than an
 * absent one.
 */
function GitHubLink() {
  const t = useT();
  if (!PROFILE.github) return null;
  return (
    <a
      href={PROFILE.github}
      target="_blank"
      rel="noreferrer"
      aria-label={`GitHub profile of ${PROFILE.name} (opens in a new tab)`}
      className={ghostPill(t)}
    >
      <GitHubMark />
      GitHub
      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </a>
  );
}

/**
 * Resume download (R5.2, R5.3, R7.1).
 *
 * Same-origin href plus `download`, so the visitor saves a file named after the
 * owner and the version date instead of whatever the server last called it. No
 * `target`, because a download needs no second tab.
 *
 * @param {{ source: "header" | "contact" }} props Which action group was used
 */
function ResumeLink({ source }) {
  const t = useT();
  return (
    <a
      href={RESUME.path}
      download={RESUME.filename}
      onClick={() => track(EVENTS.resumeDownload, { source })}
      aria-label={`Download the résumé of ${PROFILE.name} as a PDF, version ${RESUME.version}`}
      className={ghostPill(t)}
    >
      <FileDown className="h-4 w-4 shrink-0" aria-hidden />
      Résumé
    </a>
  );
}

/**
 * @param {{ source: "header" | "contact" }} props Names the action group for
 *   usage measurement; both renders are otherwise identical.
 */
function EmailActions({ source }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <a
        href={`mailto:${PROFILE.email}`}
        className={`group inline-flex items-center gap-2.5 rounded-full px-5 py-3 text-sm font-medium shadow-sm ${t.cta} ${THEME_T}`}
      >
        <Mail className="h-4 w-4 shrink-0" />
        <span className="break-all">{PROFILE.email}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </a>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Email copied" : "Copy email address"}
        className={`grid h-11 w-11 cursor-pointer place-items-center rounded-full border ${t.border} ${t.panel} ${t.ghost} ${THEME_T}`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={copied ? "check" : "copy"}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {copied ? <Check className="h-4 w-4" style={{ color: t.accent }} /> : <Copy className="h-4 w-4" />}
          </motion.span>
        </AnimatePresence>
      </button>
      <a
        href={PROFILE.linkedin}
        target="_blank"
        rel="noreferrer"
        aria-label={`LinkedIn profile of ${PROFILE.name} (opens in a new tab)`}
        className={ghostPill(t)}
      >
        <LinkedInMark />
        LinkedIn
        <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </a>
      <GitHubLink />
      <ResumeLink source={source} />
    </div>
  );
}

function Header({ mode, onToggleTheme, onOpenPalette }) {
  const t = useT();
  return (
    <motion.header variants={stagger} initial="hidden" animate="show">
      <motion.div variants={fadeUp} className="flex items-center justify-between gap-4">
        {/* Left: availability badge */}
        <div className="flex items-center gap-2.5">
          <motion.button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open command palette (⌘K)"
            className={`inline-flex min-w-0 items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest ${t.border} ${t.panel} ${t.muted} ${THEME_T}`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: t.accent }} />
              <span className="relative h-1.5 w-1.5 rounded-full" style={{ background: t.accent }} />
            </span>
            <span className="truncate">
              Open to opportunities
            </span>
          </motion.button>
        </div>

        {/* Right: search trigger + theme toggle */}
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={onOpenPalette}
            aria-label="Search (⌘K)"
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] ${t.border} ${t.panel} ${t.muted} ${t.ghost} ${THEME_T}`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <Search className="h-3 w-3" />
            <span className="hidden sm:inline">Search</span>
            <span
              className={`hidden rounded border px-1 font-mono text-[9px] sm:inline ${t.kbd} ${THEME_T}`}
            >
              ⌘K
            </span>
          </motion.button>
          <ThemeToggle mode={mode} onToggle={onToggleTheme} />
        </div>
      </motion.div>

      <motion.h1
        variants={fadeUp}
        className={`mt-12 text-5xl font-semibold tracking-[-0.045em] sm:text-6xl xl:text-7xl ${t.heading} ${THEME_T}`}
      >
        {PROFILE.name}
      </motion.h1>
      <motion.p
        variants={fadeUp}
        className="mt-3 w-fit bg-clip-text text-xl font-medium tracking-tight text-transparent sm:text-2xl"
        style={{ backgroundImage: `linear-gradient(90deg, ${t.accent}, ${t.indigo})` }}
      >
        {PROFILE.role}
      </motion.p>

      <motion.ul variants={fadeUp} className="mt-5 flex flex-wrap gap-2">
        {[
          { icon: Briefcase, text: PROFILE.experience },
          { icon: Building2, text: `${PROFILE.company} · ${PROFILE.tenure}` },
          { icon: MapPin, text: PROFILE.location },
        ].map(({ icon: Icon, text }) => (
          <li
            key={text}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${t.border} ${t.chip} ${THEME_T}`}
          >
            <Icon className="h-3.5 w-3.5" style={{ color: t.accent }} />
            {text}
          </li>
        ))}
      </motion.ul>

      <motion.p variants={fadeUp} className={`mt-6 max-w-2xl text-[15px] leading-relaxed ${t.sub} ${THEME_T}`}>
        {PROFILE.summary}
      </motion.p>

      <motion.div variants={fadeUp} className="mt-5 flex flex-wrap items-center gap-2">
        <span className={`mr-1 font-mono text-[11px] uppercase tracking-widest ${t.muted} ${THEME_T}`}>Core stack</span>
        {PROFILE.coreStack.map((tech) => (
          <span
            key={tech}
            className={`rounded-md border px-2 py-1 font-mono text-[11px] ${THEME_T}`}
            style={{ borderColor: rgba(t.accentRgb, 0.3), background: rgba(t.accentRgb, 0.07), color: t.accent }}
          >
            {tech}
          </span>
        ))}
      </motion.div>

      <motion.div variants={fadeUp} className="mt-8">
        <EmailActions source="header" />
      </motion.div>

      <motion.ul variants={stagger} className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STATS.map((stat) => (
          <StatCard key={stat.label} stat={stat} />
        ))}
      </motion.ul>
    </motion.header>
  );
}

function StatCard({ stat }) {
  const t = useT();
  const Icon = stat.icon;
  return (
    <motion.li
      variants={fadeUp}
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className={`group relative overflow-hidden rounded-2xl border p-5 ${t.border} ${t.panel} ${THEME_T}`}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: rgba(t.accentRgb, 0.22) }}
      />
      <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: rgba(t.accentRgb, 0.1), color: t.accent }}>
        <Icon className="h-4 w-4" />
      </span>
      <p className={`mt-5 flex items-baseline gap-1.5 text-3xl font-semibold tracking-tight ${t.heading} ${THEME_T}`}>
        {stat.value}
        {stat.suffix && <span className={`text-base font-medium ${t.sub}`}>{stat.suffix}</span>}
      </p>
      <p className={`mt-1 text-sm font-medium ${t.heading} ${THEME_T}`}>{stat.label}</p>
      <p className={`mt-0.5 text-xs ${t.muted} ${THEME_T}`}>{stat.detail}</p>
    </motion.li>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Project matrix                                                            */
/* ────────────────────────────────────────────────────────────────────────── */

function ProjectItem({ project, index, active, onSelect }) {
  const t = useT();
  const TypeIcon = project.type === "web" ? Monitor : Smartphone;

  return (
    <motion.li variants={fadeUp}>
      <button
        type="button"
        id={`project-btn-${project.id}`}
        aria-pressed={active}
        onMouseEnter={() => onSelect(project.id)}
        onFocus={() => onSelect(project.id)}
        onClick={() => onSelect(project.id)}
        className={`group relative w-full cursor-pointer rounded-2xl border p-5 text-left outline-none sm:p-6 ${t.border} ${t.panel} ${t.hover} ${THEME_T}`}
      >
        {active && (
          <motion.span
            layoutId="project-active-frame"
            aria-hidden
            className="pointer-events-none absolute -inset-px rounded-2xl border"
            style={{
              borderColor: rgba(t.accentRgb, 0.55),
              background: `linear-gradient(135deg, ${rgba(t.accentRgb, 0.07)}, ${rgba(t.indigoRgb, 0.04)} 55%, transparent)`,
              boxShadow: `0 0 0 3px ${rgba(t.accentRgb, 0.06)}, 0 24px 60px -34px ${rgba(t.accentRgb, 0.75)}`,
            }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
          />
        )}

        <div className="relative flex items-start gap-4 sm:gap-5">
          <span
            className={`pt-1 font-mono text-xs transition-colors duration-500 ${active ? "" : t.muted}`}
            style={active ? { color: t.accent } : undefined}
          >
            {String(index + 1).padStart(2, "0")}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h3 className={`text-base font-semibold tracking-tight sm:text-lg ${t.heading} ${THEME_T}`}>{project.title}</h3>
              <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                {project.badge && (
                  <span
                    className="rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider"
                    style={{ background: rgba(t.indigoRgb, 0.12), color: t.indigo }}
                  >
                    {project.badge}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${t.border} ${t.muted} ${THEME_T}`}
                >
                  <TypeIcon className="h-3 w-3" />
                  {project.type}
                </span>
              </div>
            </div>
            <p
              className={`mt-1 font-mono text-[11px] uppercase tracking-[0.14em] ${active ? "" : t.muted} ${THEME_T}`}
              style={active ? { color: t.accent } : undefined}
            >
              {project.subtitle}
            </p>
            <p className={`mt-3 text-sm leading-relaxed ${t.sub} ${THEME_T}`}>{project.description}</p>
            {project.highlights?.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {project.highlights.map((point) => (
                  <li key={point} className={`flex gap-2.5 text-[13px] leading-relaxed ${t.sub} ${THEME_T}`}>
                    <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full" style={{ background: t.accent }} />
                    {point}
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {project.tech.map((tech) => (
                <li key={tech} className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] ${t.border} ${t.chip} ${THEME_T}`}>
                  {tech}
                </li>
              ))}
            </ul>
          </div>

          <ArrowUpRight
            className={`mt-1 hidden h-4 w-4 shrink-0 transition-all duration-300 sm:block ${
              active ? "translate-x-0 opacity-100" : "-translate-x-1 opacity-0 group-hover:opacity-60"
            }`}
            style={{ color: t.accent }}
          />
        </div>
      </button>
    </motion.li>
  );
}

function ProjectMatrix({ activeId, onSelect }) {
  return (
    <section aria-labelledby="work-heading" className="hidden lg:block">
      <div id="work-heading">
        <SectionLabel
          index={section("work").index}
          title={section("work").label}
          hint="hover to preview →"
        />
      </div>
      <LayoutGroup id="projects">
        <motion.ul
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="mt-5 space-y-3"
        >
          {PROJECTS.map((project, i) => (
            <ProjectItem key={project.id} project={project} index={i} active={project.id === activeId} onSelect={onSelect} />
          ))}
        </motion.ul>
      </LayoutGroup>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Skills & contact                                                          */
/* ────────────────────────────────────────────────────────────────────────── */

function ExperienceSection() {
  const t = useT();
  return (
    <section aria-labelledby="experience-heading">
      <div id="experience-heading">
        <SectionLabel index={section("experience").index} title={section("experience").label} />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.7, ease: EASE }}
        className={`mt-5 rounded-2xl border p-5 sm:p-6 ${t.border} ${t.panel} ${THEME_T}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className={`text-base font-semibold tracking-tight sm:text-lg ${t.heading} ${THEME_T}`}>{EXPERIENCE.role}</h3>
            <p className="mt-0.5 text-sm font-medium" style={{ color: t.accent }}>
              {EXPERIENCE.company}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] ${t.border} ${t.chip} ${THEME_T}`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            {EXPERIENCE.period}
          </span>
        </div>
        <p className={`mt-3 text-sm leading-relaxed ${t.sub} ${THEME_T}`}>{EXPERIENCE.summary}</p>
        <ul className="mt-4 space-y-2">
          {EXPERIENCE.highlights.map((point) => (
            <li key={point} className={`flex gap-2.5 text-[13px] leading-relaxed ${t.sub} ${THEME_T}`}>
              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full" style={{ background: t.accent }} />
              {point}
            </li>
          ))}
        </ul>
      </motion.div>

      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {EDUCATION.map(({ title, detail, period, icon: Icon }) => (
          <li key={title} className={`flex items-start gap-3 rounded-2xl border p-4 ${t.border} ${t.panel} ${THEME_T}`}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: rgba(t.indigoRgb, 0.1), color: t.indigo }}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${t.heading} ${THEME_T}`}>{title}</p>
              <p className={`mt-0.5 text-xs ${t.sub} ${THEME_T}`}>{detail}</p>
              <p className={`mt-1 font-mono text-[10.5px] ${t.muted} ${THEME_T}`}>{period}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SkillGrid() {
  const t = useT();
  return (
    <section aria-labelledby="skills-heading">
      <div id="skills-heading">
        <SectionLabel index={section("skills").index} title={section("skills").label} />
      </div>
      <motion.ul
        variants={stagger}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        className="mt-5 grid gap-3 sm:grid-cols-2"
      >
        {SKILLS.map(({ category, icon: Icon, items }) => (
          <motion.li key={category} variants={fadeUp} className={`rounded-2xl border p-5 ${t.border} ${t.panel} ${THEME_T}`}>
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: rgba(t.indigoRgb, 0.1), color: t.indigo }}>
                <Icon className="h-4 w-4" />
              </span>
              <h3 className={`text-sm font-semibold ${t.heading} ${THEME_T}`}>{category}</h3>
            </div>
            <ul className="mt-4 flex flex-wrap gap-2">
              {items.map((item) => (
                <li
                  key={item}
                  className={`group inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${t.border} ${t.chip} ${THEME_T}`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full transition-transform duration-300 group-hover:scale-150"
                    style={{ background: t.accent, boxShadow: `0 0 6px ${rgba(t.accentRgb, 0.6)}` }}
                  />
                  {item}
                </li>
              ))}
            </ul>
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}

function ContactPanel() {
  const t = useT();
  return (
    <motion.section
      aria-labelledby="contact-heading"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.7, ease: EASE }}
      className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 ${t.border} ${t.panel} ${THEME_T}`}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full blur-3xl"
        style={{ background: `radial-gradient(circle, ${rgba(t.indigoRgb, 0.2)}, transparent 70%)` }}
      />
      <p className={`relative font-mono text-[11px] uppercase tracking-widest ${t.muted} ${THEME_T}`}>
        <span style={{ color: t.accent }}>{section("contact").index}</span> · {section("contact").label}
      </p>
      <h2 id="contact-heading" className={`relative mt-3 text-2xl font-semibold tracking-tight sm:text-3xl ${t.heading} ${THEME_T}`}>
        Let&apos;s engineer together.
      </h2>
      <p className={`relative mt-2 max-w-lg text-sm leading-relaxed ${t.sub} ${THEME_T}`}>
        Building a product that needs to feel genuinely native on every screen? I&apos;d love to hear about it.
      </p>
      <div className="relative mt-6">
        <EmailActions source="contact" />
      </div>
    </motion.section>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Scroll climber                                                            */
/* ────────────────────────────────────────────────────────────────────────── */

/**
 * She climbs as the visitor scrolls down and plants herself at the telescope once the
 * spring-smoothed progress reaches `summitAt`. Scrolling back up turns her to face the viewer.
 */
const CLIMBER = {
  summitAt: 0.9, // smoothProgress at which she reaches the plateau
  climb: 0.85, // fraction of the climb track that ends on the plateau
  cycles: 14, // hand-over-hand cycles across the full page
  minVelocity: 0.004, // spring velocity (progress/s) below which she's considered still
  settleMs: 160, // how long after the last movement the climbing shake stops
  mobileSummitAt: 0.95, // mobile: fraction across the top bar where she switches to the telescope
};
const MOBILE_SPRITE_W = 24;
// Mobile band: idle at a ≤4px progress bar, expanded to reveal the character for
// the scroll duration plus this cooldown after the last movement (R11.1, R11.2).
export const MOBILE_BAND_COLLAPSE_MS = 600;
const CLIMB_SPRING = { stiffness: 80, damping: 25, restDelta: 0.001 };
const SUMMIT_TEXT = "Looking forward to the next adventure. Let's engineer together.";

// Centre of the 3rem gap between col-span-7 and col-span-5 in a max-w-[1400px] px-6 12-column grid.
const GUTTER_CENTER = "calc(50% - min(100%, 1400px) / 2 + 21rem + (min(100%, 1400px) - 36rem) * 0.5833333)";
const PEAK_TOP = 112;
const PEAK_H = 26;
const APEX_Y = PEAK_TOP + 2;
const TRACK_TOP = PEAK_TOP + PEAK_H;
const TRACK_BOTTOM = 40;

const legPath = (hipX, kneeX, footX, footY) => `M${hipX} 27 L${kneeX} ${(27 + footY) / 2 - 1} L${footX} ${footY}`;

function useLimbs(phase) {
  const s = useTransform(phase, Math.sin);
  const leftLeg = useTransform(s, (v) => legPath(14.5, 10, 15, 42 + 3 * v));
  const rightLeg = useTransform(s, (v) => legPath(17.5, 22, 17, 42 - 3 * v));
  const sway = useTransform(phase, (v) => Math.sin(v / 2) * 4);
  const ponytail = useTransform(phase, (v) => {
    const swing = Math.sin(v / 2) * 2;
    return `M18.6 6.8 Q${22 + swing} 9 ${20.5 + swing} 14.5`;
  });
  return { s, leftLeg, rightLeg, sway, ponytail };
}

/** Moving up the rope: back to the viewer, reaching hand over hand. */
function ClimbingFigure({ phase }) {
  const t = useT();
  const { s, leftLeg, rightLeg, sway, ponytail } = useLimbs(phase);
  const leftArm = useTransform(s, (v) => {
    const y = 6 - 4 * v;
    return `M13.5 15 Q9.5 ${(15 + y) / 2} 15 ${y}`;
  });
  const rightArm = useTransform(s, (v) => {
    const y = 6 + 4 * v;
    return `M18.5 15 Q22.5 ${(15 + y) / 2} 17 ${y}`;
  });

  return (
    <motion.svg
      viewBox="0 0 32 48"
      className="h-12 w-8 overflow-visible"
      style={{ rotate: sway, originY: 0.1, filter: `drop-shadow(0 0 6px ${rgba(t.accentRgb, 0.5)})` }}
    >
      <g fill="none" stroke={t.figure} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <motion.path d={leftLeg} />
        <motion.path d={rightLeg} />
        <path d="M16 13V27" />
        <motion.path d={leftArm} />
        <motion.path d={rightArm} />
      </g>
      <rect x="12.5" y="14.5" width="7" height="9" rx="2" fill={t.accent} />
      <circle cx="16" cy="9" r="3.6" fill={t.figure} />
      <path d="M12.6 8.6 Q16 4 19.4 8.6" fill="none" stroke={t.figureHair} strokeWidth="2.2" strokeLinecap="round" />
      <motion.path d={ponytail} fill="none" stroke={t.figureHair} strokeWidth="2.2" strokeLinecap="round" />
    </motion.svg>
  );
}

/** Moving down the rope: turned to face the viewer, gazing back up at the peak. */
function ReminiscingFigure({ phase }) {
  const t = useT();
  const { s, leftLeg, rightLeg, sway, ponytail } = useLimbs(phase);
  const leftArm = useTransform(s, (v) => `M13.5 15 Q11.5 ${9 + v} 15 ${3 + 1.5 * v}`);
  const rightArm = useTransform(s, (v) => `M18.5 15 Q20.5 ${9 - v} 17 ${3 - 1.5 * v}`);

  return (
    <div className="relative">
      <motion.svg
        viewBox="0 0 32 48"
        className="h-12 w-8 overflow-visible"
        style={{ rotate: sway, originY: 0.1, filter: `drop-shadow(0 0 6px ${rgba(t.accentRgb, 0.45)})` }}
      >
        <g fill="none" stroke={t.figure} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <motion.path d={leftLeg} />
          <motion.path d={rightLeg} />
          <path d="M16 13.5V27" />
          <motion.path d={leftArm} />
          <motion.path d={rightArm} />
        </g>
        <path d="M14 14.5 L14.6 22M18 14.5 L17.4 22" stroke={t.accent} strokeWidth="1.4" strokeLinecap="round" />
        <motion.path d={ponytail} fill="none" stroke={t.figureHair} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="16" cy="10" r="3.6" fill={t.figure} />
        <path d="M12.6 9.4 Q16 4.8 19.4 9.4" fill="none" stroke={t.figureHair} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="14.8" cy="9.4" r="0.6" fill={t.figureEye} />
        <circle cx="17.2" cy="9.4" r="0.6" fill={t.figureEye} />
      </motion.svg>
      <motion.span
        className="absolute -left-2.5 -top-3 flex items-end gap-[2px]"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.15, duration: 0.3 }}
      >
        <motion.span
          className={`grid h-3.5 w-3.5 place-items-center rounded-full border text-[7px] leading-none ${t.panel} ${t.border}`}
          style={{ color: t.accent }}
          animate={{ y: [0, -2, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        >
          ✦
        </motion.span>
        <span className="mb-[1px] h-1 w-1 rounded-full" style={{ background: rgba(t.accentRgb, 0.5) }} />
      </motion.span>
    </div>
  );
}

/** Summit: standing still, eye to a small telescope, looking out to what's next. */
function TelescopeFigure() {
  const t = useT();
  return (
    <svg viewBox="0 0 48 44" className="h-11 w-12 overflow-visible" style={{ filter: `drop-shadow(0 0 6px ${rgba(t.accentRgb, 0.5)})` }}>
      <motion.path
        d="M43 6.2 L60 -1 L60 13 Z"
        fill={t.accent}
        initial={{ opacity: 0.08 }}
        animate={{ opacity: [0.08, 0.3, 0.08] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      />
      <path d="M31 11 L26.5 43.5M31 11 L35.5 43.5M31 11 V43.5" stroke={t.figure} strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M21 14.5 L40 7.4" stroke={t.figure} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M38.5 7.9 L42.6 6.4" stroke={t.accent} strokeWidth="4.4" strokeLinecap="round" />
      <g fill="none" stroke={t.figure} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 29 L12 43.5M15 29 L18 43.5" />
        <path d="M16 16.5 L15 29" />
        <path d="M16 19 L21 18.5 L24.5 13.4" />
        <path d="M16 20 L23.5 21 L28.5 11.6" />
      </g>
      <rect x="10.4" y="16.6" width="4.6" height="9" rx="1.8" fill={t.accent} />
      <path d="M15.6 10.4 Q11 11 11.6 15.6" fill="none" stroke={t.figureHair} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="17.6" cy="12" r="3.4" fill={t.figure} />
      <path d="M14.5 11.2 Q16.8 7.4 21 10" fill="none" stroke={t.figureHair} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function SummitBurst() {
  const t = useT();
  return (
    <span className="absolute left-1/2" style={{ top: APEX_Y }}>
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            className="absolute h-1 w-1 rounded-full"
            style={{ background: i % 2 ? t.indigo : t.accent, boxShadow: `0 0 6px ${t.accent}` }}
            initial={{ x: -2, y: -2, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(angle) * 24 - 2, y: Math.sin(angle) * 24 - 2, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
          />
        );
      })}
    </span>
  );
}

const turn = {
  initial: { opacity: 0, rotateY: -90 },
  animate: { opacity: 1, rotateY: 0, transition: { duration: 0.18, ease: EASE } },
  exit: { opacity: 0, rotateY: 90, transition: { duration: 0.14 } },
};

/** Shared by both layouts: raw scroll → damped spring, plus the moving/direction gait state. */
function useClimberPhysics(targetRef) {
  // 1. Raw scroll progress across the whole page container.
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ["start start", "end end"] });

  // 2. Damped spring: gives her weight and irons out jerky trackpad / wheel input.
  const smoothProgress = useSpring(scrollYProgress, CLIMB_SPRING);
  const phase = useTransform(smoothProgress, (v) => v * CLIMBER.cycles * Math.PI * 2);

  // 4. Gait, driven by the spring (not raw scroll) so it matches what's on screen.
  const [gait, setGait] = useState({ moving: false, up: true });
  const settleTimer = useRef(undefined);

  useMotionValueEvent(smoothProgress, "change", () => {
    const velocity = smoothProgress.getVelocity();
    if (Math.abs(velocity) < CLIMBER.minVelocity) return;
    const up = velocity > 0;
    setGait((g) => (g.moving && g.up === up ? g : { moving: true, up }));
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setGait((g) => ({ ...g, moving: false })), CLIMBER.settleMs);
  });
  useEffect(() => () => clearTimeout(settleTimer.current), []);

  return { smoothProgress, phase, gait };
}

function useThreshold(value, threshold) {
  const [past, setPast] = useState(() => value.get() >= threshold);
  useMotionValueEvent(value, "change", (v) => setPast(v >= threshold));
  return past;
}

/** Climbing (moving forward) or reminiscing (moving back), with a micro-shake while in motion. */
function ClimberSprite({ gait, phase }) {
  return (
    <motion.div
      animate={gait.moving ? { x: [0, -0.8, 0.8, -0.4, 0], rotate: [0, -1.5, 1.5, -0.6, 0] } : { x: 0, rotate: 0 }}
      transition={gait.moving ? { duration: 0.3, repeat: Infinity, ease: "easeInOut" } : { duration: 0.25 }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={gait.up ? "up" : "down"} {...turn}>
          {gait.up ? <ClimbingFigure phase={phase} /> : <ReminiscingFigure phase={phase} />}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function ScrollClimber({ targetRef }) {
  const physics = useClimberPhysics(targetRef);
  return (
    <>
      <DesktopRail {...physics} />
      <MobileTrack {...physics} />
    </>
  );
}

/** lg and up: vertical rope in the column gap. */
function DesktopRail({ smoothProgress, phase, gait }) {
  const t = useT();

  // 3. 0% → 85% of the climb track. The track is sized so 85% lands exactly on the summit
  //    plateau; applied as an upward translate so it stays on the compositor.
  const climberY = useTransform(smoothProgress, [0, CLIMBER.summitAt], ["0%", `${CLIMBER.climb * 100}%`]);
  const lift = useTransform(climberY, (v) => `-${v}`);
  const trailScale = useTransform(smoothProgress, [0, CLIMBER.summitAt], [0, CLIMBER.climb]);
  const ropeOffset = useTransform(smoothProgress, [0, 1], [0, -240]);
  const summit = useThreshold(smoothProgress, CLIMBER.summitAt);

  const trailGradient = `linear-gradient(0deg, ${t.indigo}, ${t.accent})`;
  const trailGlow = `0 0 12px ${rgba(t.accentRgb, 0.6)}, 0 0 2px ${rgba(t.accentRgb, 0.9)}`;
  const trackSpan = `calc((100vh - ${TRACK_TOP + TRACK_BOTTOM}px) / ${CLIMBER.climb})`;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-y-0 z-10 hidden w-12 -translate-x-1/2 lg:block"
      style={{ left: GUTTER_CENTER }}
    >
      {/* Peak */}
      <svg viewBox="0 0 44 26" className="absolute left-1/2 w-11 -translate-x-1/2 overflow-visible" style={{ top: PEAK_TOP, height: PEAK_H }}>
        <path d="M0 26 L15 8 L22 2 L27 7 L33 4 L44 26Z" fill={t.peakFill} fillOpacity="0.7" />
        <motion.path
          d="M0 26 L15 8 L22 2 L27 7 L33 4 L44 26"
          fill="none"
          strokeWidth="1.2"
          strokeLinejoin="round"
          initial={false}
          animate={{ stroke: summit ? t.accent : t.peakStroke }}
          transition={{ duration: 0.6 }}
        />
        <path d="M19 4.6 L22 2 L25 5 L22 4.2Z" fill={t.figure} fillOpacity="0.6" />
      </svg>

      {/* Rope: apex → base */}
      <svg className="absolute left-1/2 w-2 -translate-x-1/2 overflow-visible" style={{ top: APEX_Y, bottom: TRACK_BOTTOM, height: `calc(100% - ${APEX_Y + TRACK_BOTTOM}px)` }}>
        <line x1="4" x2="4" y1="0" y2="100%" stroke={t.rope} strokeWidth="2" />
        <motion.line
          x1="4"
          x2="4"
          y1="0"
          y2="100%"
          stroke={t.ropeDash}
          strokeWidth="2"
          strokeDasharray="1.5 5"
          strokeLinecap="round"
          style={{ strokeDashoffset: ropeOffset }}
        />
      </svg>

      {/* Final stretch from plateau to apex, lit on arrival */}
      <motion.div
        className="absolute left-1/2 w-[2px] -translate-x-1/2"
        style={{ top: APEX_Y, height: TRACK_TOP - APEX_Y, background: t.accent, boxShadow: trailGlow }}
        initial={false}
        animate={{ opacity: summit ? 1 : 0 }}
        transition={{ duration: 0.4 }}
      />

      {/* Climb track: its bottom is the base, 85% of its height is the plateau. */}
      <div className="absolute inset-x-0" style={{ bottom: TRACK_BOTTOM, height: trackSpan }}>
        <motion.div
          className="absolute bottom-0 left-1/2 h-full w-[2px] -translate-x-1/2 rounded-full"
          style={{ scaleY: trailScale, originY: 1, background: trailGradient, boxShadow: trailGlow }}
        />

        <AnimatePresence>
          {!summit && (
            <motion.div
              key="traveller"
              className="absolute inset-0"
              style={{ y: lift }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.25 } }}
            >
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[80%]" style={{ perspective: 400 }}>
                <ClimberSprite gait={gait} phase={phase} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Summit */}
      <AnimatePresence>
        {summit && (
          <motion.div key="summit" className="absolute inset-0" exit={{ opacity: 0, transition: { duration: 0.25 } }}>
            <motion.span
              className="absolute left-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full blur-md"
              style={{ top: APEX_Y, background: rgba(t.accentRgb, 0.3) }}
              animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.5, 0.9, 0.5] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <SummitBurst />
            <motion.div
              className="absolute left-1/2"
              style={{ top: APEX_Y - 44, x: "-50%" }}
              initial={{ opacity: 0, y: 14, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
            >
              <TelescopeFigure />
            </motion.div>
            <motion.p
              className="absolute font-mono text-[10px] leading-[14px] tracking-[0.14em]"
              style={{
                top: TRACK_TOP + 14,
                left: "calc(50% + 7px)",
                maxHeight: `calc(100vh - ${TRACK_TOP + 80}px)`,
                writingMode: "vertical-lr",
                color: t.accent,
                textShadow: `0 0 10px ${rgba(t.accentRgb, 0.45)}`,
              }}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.7, ease: EASE }}
            >
              {SUMMIT_TEXT}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * True while the page is scrolling and for {@link MOBILE_BAND_COLLAPSE_MS} after
 * the last movement, so the mobile band can expand for the scroll duration plus
 * the cooldown (R11.2). Stays `false` throughout under reduced motion (R11.4).
 *
 * @param {import("framer-motion").MotionValue<number>} smoothProgress
 * @param {boolean} enabled - Whether scroll-driven expansion is allowed.
 * @returns {boolean} Whether the band should currently be expanded.
 */
export function useBandExpanded(smoothProgress, enabled) {
  const [expanded, setExpanded] = useState(false);
  const collapseTimer = useRef(undefined);

  useMotionValueEvent(smoothProgress, "change", () => {
    if (!enabled) return;
    if (Math.abs(smoothProgress.getVelocity()) < CLIMBER.minVelocity) return;
    setExpanded(true);
    clearTimeout(collapseTimer.current);
    collapseTimer.current = setTimeout(() => setExpanded(false), MOBILE_BAND_COLLAPSE_MS);
  });

  useEffect(() => {
    if (enabled) return undefined;
    // Reduced motion (or any disabled state) collapses immediately and stays put.
    clearTimeout(collapseTimer.current);
    setExpanded(false);
    return undefined;
  }, [enabled]);

  useEffect(() => () => clearTimeout(collapseTimer.current), []);

  return enabled && expanded;
}

/**
 * Below lg: a viewport-pinned band at the top. Idle it is a ≤4px progress bar;
 * while scrolling it expands to reveal the character for the scroll duration plus
 * 600ms, then collapses (R11.1, R11.2). The band keeps `pointer-events-none` so
 * content beneath stays reachable (R11.3). Under reduced motion it is a static
 * progress bar with no character animation (R11.4).
 */
function MobileTrack({ smoothProgress, phase, gait }) {
  const t = useT();
  const { prefersReducedMotion } = useMediaFlags();
  const expanded = useBandExpanded(smoothProgress, !prefersReducedMotion);
  // Translate % is relative to the lane, which is inset by the sprite width so she never clips the edge.
  const x = useTransform(smoothProgress, [0, 1], ["0%", "100%"]);
  const summit = useThreshold(smoothProgress, CLIMBER.mobileSummitAt);

  return (
    <motion.div
      aria-hidden
      className="pinned pointer-events-none fixed inset-x-0 top-0 z-40 overflow-hidden lg:hidden"
      initial={false}
      animate={{ height: expanded ? 48 : 4 }}
      transition={{ duration: 0.28, ease: EASE }}
    >
      <div className={`relative h-1 w-full ${t.track} ${THEME_T}`}>
        <motion.div
          className="absolute inset-0"
          style={{
            scaleX: smoothProgress,
            originX: 0,
            background: `linear-gradient(90deg, ${t.accent}, ${t.indigo})`,
            boxShadow: `0 0 10px ${rgba(t.accentRgb, 0.6)}`,
          }}
        />
      </div>

      {!prefersReducedMotion && (
        <div className="absolute left-1 top-0 h-full" style={{ width: `calc(100% - ${MOBILE_SPRITE_W + 8}px)` }}>
          <motion.div className="absolute inset-0" style={{ x }}>
            <AnimatePresence initial={false}>
              {expanded && (
                summit ? (
                  <motion.div
                    key="telescope"
                    className="absolute left-0 top-1.5"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
                    transition={{ type: "spring", stiffness: 300, damping: 22 }}
                  >
                    <div className="h-[27px] w-[29px]">
                      <div className="origin-top-left scale-[0.6]">
                        <TelescopeFigure />
                      </div>
                    </div>
                    <span className="absolute left-0 top-[26px] h-[2px] w-[30px] rounded-full" style={{ background: t.accent, boxShadow: `0 0 6px ${t.accent}` }} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="traverse"
                    className="absolute left-0 top-0.5"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    style={{ width: MOBILE_SPRITE_W, perspective: 400 }}
                  >
                    <div className="origin-top-left scale-[0.66]">
                      <ClimberSprite gait={gait} phase={phase} />
                    </div>
                  </motion.div>
                )
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Backdrop                                                                  */
/* ────────────────────────────────────────────────────────────────────────── */

function Backdrop() {
  const t = useT();
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${t.gridLine} 1px, transparent 1px), linear-gradient(90deg, ${t.gridLine} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black 25%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black 25%, transparent 80%)",
        }}
      />
      <div
        className="absolute -left-48 -top-48 h-[560px] w-[560px] rounded-full blur-[140px] transition-colors duration-500"
        style={{ background: rgba(t.accentRgb, t.glowAlpha) }}
      />
      <div
        className="absolute -right-40 top-1/3 h-[520px] w-[520px] rounded-full blur-[150px] transition-colors duration-500"
        style={{ background: rgba(t.indigoRgb, t.glowAlpha) }}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Page                                                                      */
/* ────────────────────────────────────────────────────────────────────────── */

export default function Portfolio() {
  const [mode, toggleMode] = useThemeMode();
  const t = THEMES[mode];
  const { activeId, activeProject, select, step, byIndex, LiveRegion } = useProjectSelection();
  const pageRef = useRef(null);

  // Soft selection for hover/focus/deck drivers; click intent is layered on in
  // task 13.1 via the `commit` flag the hook already accepts.
  const handleSelect = useCallback((id) => select(id), [select]);

  // ── Command Palette state ──
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);

  // ── Global keyboard shortcuts ──
  // One capture-phase listener owns every key through the precedence ladder
  // (Decision 5). The palette counts as the open overlay; its own search field
  // is a text input, so rung 2 passes typed characters through while rung 1
  // keeps Cmd/Ctrl+K working everywhere. Tour, lightbox and shortcut-sheet
  // handlers land with their tasks; omitting them here means those rungs
  // resolve and no-op until then.
  // Keyboard selection moves focus to the chosen project so the preview scrolls
  // into view and a screen reader lands on the new heading (R15.7). The matrix
  // button owns selection through its `onFocus`, so focusing it both selects and
  // scrolls; on viewports where the matrix is not rendered the focus simply
  // no-ops and the deck handles scrolling. Focus is deferred a frame so the
  // freshly selected row has committed.
  const focusProjectById = useCallback((id) => {
    if (typeof document === "undefined") return;
    requestAnimationFrame(() => {
      const btn = document.getElementById(`project-btn-${id}`);
      if (!btn) return;
      btn.focus({ preventScroll: true });
      btn.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }, []);

  const stepAndFocus = useCallback(
    (delta) => {
      const from = Math.max(0, PROJECTS.findIndex((p) => p.id === activeId));
      const n = PROJECTS.length;
      const nextId = PROJECTS[(((from + delta) % n) + n) % n].id;
      step(delta);
      focusProjectById(nextId);
    },
    [activeId, step, focusProjectById]
  );

  const byIndexAndFocus = useCallback(
    (oneBased) => {
      byIndex(oneBased);
      const target = PROJECTS[oneBased - 1];
      if (target) focusProjectById(target.id);
    },
    [byIndex, focusProjectById]
  );

  useKeyboardLayer({
    isOverlayOpen: () => paletteOpen,
    togglePalette: () => setPaletteOpen((o) => !o),
    onEscape: closePalette,
    projectNext: () => stepAndFocus(1),
    projectPrev: () => stepAndFocus(-1),
    byIndex: byIndexAndFocus,
    toggleTheme: toggleMode,
  });

  return (
    <ThemeContext.Provider value={t}>
      <MotionConfig reducedMotion="user">
        <div
          ref={pageRef}
          className={`relative min-h-screen overflow-x-clip font-sans antialiased ${t.canvas} ${THEME_T}`}
          style={{ "--focus-ring": t.focusRing, "--focus-ring-on": t.pageHex }}
        >
          {/* First focusable element: jump past the chrome straight to the work (R15.8). */}
          <a href="#main" className="skip-link">
            Skip to main content
          </a>
          <Backdrop />
          <ScrollClimber targetRef={pageRef} />

          {/* Shared polite live region: every selection path announces here (R22.6). */}
          <LiveRegion />

          {/* ⌘K Command Palette */}
          <CommandPalette
            open={paletteOpen}
            onClose={closePalette}
            activeProjectId={activeId}
            onSelectProject={(id) => select(id, { commit: true })}
            mode={mode}
            onToggleTheme={toggleMode}
          />

          <main
            id="main"
            tabIndex={-1}
            className="relative mx-auto grid max-w-[1400px] grid-cols-1 items-start gap-12 px-6 py-12 outline-none lg:grid-cols-12"
          >
            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1">
              <Header mode={mode} onToggleTheme={toggleMode} onOpenPalette={openPalette} />
            </div>

            {/* Desktop sticky device preview — hidden on mobile */}
            <aside className="hidden lg:sticky lg:top-12 lg:col-span-5 lg:col-start-8 lg:row-span-5 lg:row-start-1 lg:block">
              <DevicePreview project={activeProject} variant="desktop" />
            </aside>

            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-2">
              <ProjectMatrix activeId={activeId} onSelect={handleSelect} />
            </div>

            {/* Mobile swipeable deck — shown only below lg */}
            <div className="lg:hidden">
              <ProjectDeck activeId={activeId} onSelect={handleSelect} />
            </div>

            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-3">
              <ExperienceSection />
            </div>

            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-4">
              <SkillGrid />
            </div>

            <div className="lg:col-span-7 lg:col-start-1 lg:row-start-5">
              <ContactPanel />
              {/* The disclaimer lives here rather than under the device so the
                  first viewport shows the work instead of legal text (R4.1). */}
              <footer className={`mt-10 font-mono text-[11px] ${t.muted} ${THEME_T}`}>
                <p className="max-w-[640px] text-[10.5px] leading-relaxed">
                  <span className={`${t.sub} ${THEME_T}`}>Disclaimer:</span> {DISCLAIMER}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <span>
                    © {new Date().getFullYear()} {PROFILE.name}
                  </span>
                  <span>React · Tailwind CSS · Framer Motion</span>
                </div>
              </footer>
            </div>
          </main>
        </div>
      </MotionConfig>
    </ThemeContext.Provider>
  );
}
