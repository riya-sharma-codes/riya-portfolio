/**
 * CommandPalette — ⌘K / Ctrl+K overlay
 *
 * Three groups:
 *   1. PROJECTS  — fuzzy-filtered by the search query; navigates the device preview
 *   2. SECTIONS  — scroll the page to the matching section heading
 *   3. ACTIONS   — theme toggle, copy email, download résumé, keyboard shortcuts help
 *
 * Keyboard nav: ArrowUp / ArrowDown move the highlight; Enter / click activates;
 * Escape and a backdrop click close. The palette traps focus while open.
 *
 * Uses the same ThemeContext / useT / rgba / THEME_T tokens as every other surface.
 * No inline hex or rgb() literals — all colour comes from the token set.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  FileDown,
  Hash,
  Keyboard,
  Link2,
  Monitor,
  Moon,
  PlayCircle,
  Search,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import { GitHubMark, LinkedInMark } from "./BrandMarks";

import { PROJECTS } from "./data/projects";
import { PROFILE, RESUME } from "./data/content";
import { buildCommands, filterCommands } from "./lib/commands";
import { absoluteDeepLink } from "./lib/deepLink";
import { EVENTS, track } from "./lib/analytics";
import { THEME_T, rgba, useT } from "./theme/themes";

/* ─── constants ─────────────────────────────────────────────────────────────── */

const SHORTCUT_T = "T";
const SHORTCUT_PALETTE = "K"; // shown in hint; the listener is in Portfolio

/* ─── view decoration ────────────────────────────────────────────────────────── */

/** Fast lookup from a project id to its type, for the project-row icon. */
const PROJECT_TYPE_BY_ID = new Map(PROJECTS.map((p) => [p.id, p.type]));

/** Fast lookup from a project id to its badge, for the project-row badge chip. */
const PROJECT_BADGE_BY_ID = new Map(PROJECTS.map((p) => [p.id, p.badge]));

/**
 * Map a derived {@link import("./lib/commands").Command} to the extra props the
 * `Row` renders — icon, badge, meta and keyboard hints. The command list is the
 * single source of truth; this only decorates it for display.
 *
 * @param {import("./lib/commands").Command} cmd
 * @param {string} mode  Active theme mode, for the theme-toggle icon
 * @param {boolean} copied  Whether the email was just copied, for its row
 * @returns {{ icon: Function, label: string, sub?: string, badge?: string, meta?: string, kbd?: string[] }}
 */
function decorate(cmd, mode, copied) {
  if (cmd.kind === "project") {
    const type = PROJECT_TYPE_BY_ID.get(cmd.targetId);
    return {
      icon: type === "web" ? Monitor : Smartphone,
      label: cmd.title,
      sub: cmd.sub,
      badge: PROJECT_BADGE_BY_ID.get(cmd.targetId) ?? undefined,
      meta: type,
    };
  }
  if (cmd.kind === "section") {
    return { icon: Hash, label: cmd.title, sub: cmd.sub };
  }
  switch (cmd.key) {
    case "action:theme":
      return {
        icon: mode === "dark" ? Sun : Moon,
        label: mode === "dark" ? "Switch to light theme" : "Switch to dark theme",
        kbd: [SHORTCUT_T],
      };
    case "action:copy-email":
      return { icon: copied ? Check : Copy, label: copied ? "Email copied!" : cmd.title };
    case "action:resume":
      return { icon: FileDown, label: cmd.title, meta: "PDF" };
    case "action:github":
      return { icon: GitHubMark, label: cmd.title };
    case "action:linkedin":
      return { icon: LinkedInMark, label: cmd.title };
    case "action:tour":
      return { icon: PlayCircle, label: cmd.title };
    case "action:copy-link":
      return { icon: Link2, label: cmd.title };
    case "action:shortcuts":
      return { icon: Keyboard, label: cmd.title, kbd: ["?"] };
    default:
      return { icon: Hash, label: cmd.title };
  }
}

/* ─── Kbd chip ────────────────────────────────────────────────────────────────── */

function Kbd({ children }) {
  const t = useT();
  return (
    <span
      className={`inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded border px-1 font-mono text-[10px] leading-none ${t.kbd} ${THEME_T}`}
    >
      {children}
    </span>
  );
}

/* ─── Result row ──────────────────────────────────────────────────────────────── */

function Row({ id, icon: Icon, label, sub, badge, meta, kbd, active, onSelect, onPointerMove }) {
  const t = useT();
  const rowRef = useRef(null);

  // Scroll into view when keyboard-activated.
  useEffect(() => {
    if (active) rowRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <motion.button
      ref={rowRef}
      type="button"
      id={id}
      role="option"
      aria-selected={active}
      onPointerMove={onPointerMove}
      onClick={onSelect}
      className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none ${THEME_T}`}
      style={active ? { background: rgba(t.accentRgb, 0.09) } : undefined}
      animate={{ backgroundColor: active ? rgba(t.accentRgb, 0.09) : t.transparent }}
      transition={{ duration: 0.12 }}
    >
      {/* Icon */}
      <span
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
        style={{
          background: active ? rgba(t.accentRgb, 0.15) : rgba(t.accentRgb, 0.07),
          color: active ? t.accent : t.indigo,
        }}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>

      {/* Text */}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-sm font-medium ${active ? "" : t.heading} ${THEME_T}`}
          style={active ? { color: t.accent } : undefined}
        >
          {label}
        </span>
        {sub && (
          <span className={`block truncate font-mono text-[10.5px] uppercase tracking-[0.12em] ${t.muted} ${THEME_T}`}>
            {sub}
          </span>
        )}
      </span>

      {/* Right side: badge / meta / kbd */}
      <span className="flex shrink-0 items-center gap-2">
        {badge && (
          <span
            className="rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider"
            style={{ background: rgba(t.indigoRgb, 0.12), color: t.indigo }}
          >
            {badge}
          </span>
        )}
        {meta && (
          <span className={`hidden font-mono text-[10.5px] sm:inline ${t.muted} ${THEME_T}`}>{meta}</span>
        )}
        {kbd && (
          <span className="flex items-center gap-1">
            {kbd.map((k) => <Kbd key={k}>{k}</Kbd>)}
          </span>
        )}
      </span>
    </motion.button>
  );
}

/* ─── Group label ─────────────────────────────────────────────────────────────── */

function GroupLabel({ children }) {
  const t = useT();
  return (
    <p className={`mb-1 mt-2 px-3 font-mono text-[10px] uppercase tracking-widest first:mt-0 ${t.muted} ${THEME_T}`}>
      {children}
    </p>
  );
}

/* ─── Shortcuts help ─────────────────────────────────────────────────────────── */

const SHORTCUT_ROWS = [
  { keys: ["⌘", SHORTCUT_PALETTE], desc: "Open command palette" },
  { keys: ["↑", "↓"], desc: "Navigate results" },
  { keys: ["↵"], desc: "Select / open" },
  { keys: ["Esc"], desc: "Close" },
  { keys: [SHORTCUT_T], desc: "Toggle light / dark" },
  { keys: ["1", "–", "5"], desc: "Jump to project" },
];

function ShortcutsHelp({ onClose }) {
  const t = useT();
  return (
    <div className="space-y-1 px-1 py-2">
      {SHORTCUT_ROWS.map(({ keys, desc }) => (
        <div key={desc} className="flex items-center justify-between gap-4 rounded-lg px-2 py-1.5">
          <span className={`text-sm ${t.sub} ${THEME_T}`}>{desc}</span>
          <span className="flex shrink-0 items-center gap-1">
            {keys.map((k) => <Kbd key={k}>{k}</Kbd>)}
          </span>
        </div>
      ))}
      <div className="pt-2">
        <button
          type="button"
          onClick={onClose}
          className={`w-full rounded-xl py-2 text-sm font-medium ${t.ghost} ${THEME_T}`}
          style={{ color: t.accent }}
        >
          Back
        </button>
      </div>
    </div>
  );
}

/* ─── Main palette ────────────────────────────────────────────────────────────── */

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string} props.activeProjectId
 * @param {(id: string) => void} props.onSelectProject
 * @param {string} props.mode
 * @param {() => void} props.onToggleTheme
 * @param {() => void} [props.onStartTour]  Optional Tour_Mode starter; wired in a later task
 * @param {() => void} [props.onCopyProjectLink]  Optional override for copying the project link
 */
export function CommandPalette({
  open,
  onClose,
  activeProjectId,
  onSelectProject,
  mode,
  onToggleTheme,
  onStartTour,
  onCopyProjectLink,
}) {
  const t = useT();
  const searchId = useId();
  const listId = useId();
  const inputRef = useRef(null);
  const scrollRef = useRef(null);

  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [copied, setCopied] = useState(false);

  /* ── Reset on open + fire analytics ── */
  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      setShowShortcuts(false);
      setCopied(false);
      track(EVENTS.paletteOpen, {});
    }
  }, [open]);

  /* ── Focus input on open ── */
  useEffect(() => {
    if (open) {
      const raf = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(raf);
    }
  }, [open]);

  /* ── Derive the command list (pure) then decorate it for display ── */
  const commands = useMemo(() => buildCommands({
    onSelectProject: (id) => {
      onSelectProject(id);
      track(EVENTS.projectSelect, { id, source: "palette" });
      onClose();
    },
    onNavigateSection: (id) => {
      document.getElementById(`${id}-heading`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      onClose();
    },
    onToggleTheme: () => { onToggleTheme(); onClose(); },
    onCopyEmail: () => {
      navigator.clipboard.writeText(PROFILE.email).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }).catch(() => {
        window.location.href = `mailto:${PROFILE.email}`;
      });
    },
    onDownloadResume: () => {
      const a = document.createElement("a");
      a.href = RESUME.path;
      a.download = RESUME.filename;
      a.click();
      track(EVENTS.resumeDownload, { source: "palette" });
      onClose();
    },
    onOpenGithub: () => {
      if (PROFILE.github) window.open(PROFILE.github, "_blank", "noreferrer");
      onClose();
    },
    onOpenLinkedin: () => {
      if (PROFILE.linkedin) window.open(PROFILE.linkedin, "_blank", "noreferrer");
      onClose();
    },
    onStartTour: () => {
      onStartTour?.();
      track(EVENTS.tourStart, { source: "palette" });
      onClose();
    },
    onCopyProjectLink: () => {
      if (onCopyProjectLink) { onCopyProjectLink(); onClose(); return; }
      navigator.clipboard?.writeText(absoluteDeepLink(activeProjectId)).finally(onClose);
    },
    onOpenShortcuts: () => { setShowShortcuts(true); setCursor(0); },
  }), [
    onSelectProject, onClose, onToggleTheme, onStartTour,
    onCopyProjectLink, activeProjectId,
  ]);

  /* ── Filter (one substring definition) then regroup for display ── */
  const results = useMemo(() => {
    if (showShortcuts) return [];
    const visible = filterCommands(commands, query).map((cmd) => ({
      ...cmd,
      ...decorate(cmd, mode, copied),
    }));

    const groups = new Map();
    for (const cmd of visible) {
      if (!groups.has(cmd.group)) groups.set(cmd.group, []);
      groups.get(cmd.group).push(cmd);
    }
    return [...groups.entries()].map(([group, rows]) => ({ group, rows }));
  }, [commands, query, showShortcuts, mode, copied]);

  const flat = useMemo(() => results.flatMap((g) => g.rows), [results]);
  const safeIndex = Math.min(cursor, Math.max(0, flat.length - 1));

  /* ── Execute a command's own action thunk ── */
  const handleSelect = useCallback((item) => {
    item?.action?.();
  }, []);

  /* ── Keyboard navigation ── */
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (showShortcuts) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setCursor((c) => Math.min(c + 1, flat.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setCursor((c) => Math.max(c - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleSelect(flat[safeIndex]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, flat, safeIndex, showShortcuts, handleSelect, onClose]);

  /* ── Reset cursor on query change ── */
  useEffect(() => { setCursor(0); }, [query]);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="palette-backdrop"
            className="fixed inset-0 z-50"
            style={{ background: t.scrim }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden
          />

          {/* Panel */}
          <motion.div
            key="palette-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="fixed inset-x-4 top-[12vh] z-50 mx-auto max-w-[560px] overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              borderColor: rgba(t.accentRgb, 0.2),
              boxShadow: `0 0 0 1px ${rgba(t.accentRgb, 0.1)}, 0 32px 80px -16px ${t.paletteShadow}, 0 0 60px -20px ${rgba(t.accentRgb, 0.25)}`,
            }}
            initial={{ opacity: 0, scale: 0.95, y: -16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
          >
            {/* Glass background */}
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(145deg, ${t.paletteGlassFrom} 0%, ${t.paletteGlassTo} 100%)`,
                backdropFilter: "blur(20px)",
              }}
            />

            <div className="relative flex flex-col">
              {/* ── Search bar ── */}
              <div className={`flex items-center gap-3 border-b px-4 py-3.5 ${t.border} ${THEME_T}`}>
                <Search className={`h-4 w-4 shrink-0 ${t.muted} ${THEME_T}`} />
                <input
                  ref={inputRef}
                  id={searchId}
                  type="text"
                  role="combobox"
                  aria-expanded={open}
                  aria-controls={listId}
                  aria-activedescendant={flat[safeIndex]?.id}
                  placeholder={showShortcuts ? "Keyboard shortcuts" : "Search projects, sections, actions…"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={showShortcuts}
                  className={`flex-1 bg-transparent text-sm outline-none placeholder:${t.muted} ${t.heading} ${THEME_T}`}
                />
                <div className="flex items-center gap-1.5">
                  {query && !showShortcuts && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className={`rounded-md p-0.5 ${t.ghost} ${THEME_T}`}
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <Kbd>Esc</Kbd>
                </div>
              </div>

              {/* ── Results or shortcuts ── */}
              <div
                ref={scrollRef}
                id={listId}
                role="listbox"
                className="max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain p-2"
              >
                {showShortcuts ? (
                  <ShortcutsHelp onClose={() => { setShowShortcuts(false); setCursor(0); }} />
                ) : flat.length === 0 ? (
                  <p className={`px-3 py-8 text-center text-sm ${t.muted} ${THEME_T}`}>
                    No results for <span style={{ color: t.accent }}>"{query}"</span>
                  </p>
                ) : (
                  results.map((group) => (
                    <div key={group.group}>
                      <GroupLabel>{group.group}</GroupLabel>
                      {group.rows.map((item) => {
                        const globalIdx = flat.findIndex((f) => f.id === item.id);
                        return (
                          <Row
                            key={item.key}
                            {...item}
                            active={globalIdx === safeIndex}
                            onSelect={() => handleSelect(item)}
                            onPointerMove={() => setCursor(globalIdx)}
                          />
                        );
                      })}
                    </div>
                  ))
                )}
              </div>

              {/* ── Footer hint ── */}
              {!showShortcuts && (
                <div className={`flex items-center justify-between border-t px-4 py-2.5 ${t.border} ${THEME_T}`}>
                  <div className={`flex items-center gap-3 font-mono text-[10px] ${t.muted} ${THEME_T}`}>
                    <span className="flex items-center gap-1">
                      <Kbd>↑</Kbd><Kbd>↓</Kbd> navigate
                    </span>
                    <span className="flex items-center gap-1">
                      <Kbd>↵</Kbd> open
                    </span>
                    <span className="flex items-center gap-1">
                      <Kbd>1</Kbd>–<Kbd>5</Kbd> jump
                    </span>
                  </div>
                  <span className={`flex items-center gap-1 font-mono text-[10px] ${t.muted} ${THEME_T}`}>
                    <Kbd>⌘</Kbd><Kbd>{SHORTCUT_PALETTE}</Kbd>
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
