import { motion } from "framer-motion";

import { WITHHELD_REASON } from "../data/projects";
import { THEME_T, rgba, useT } from "../theme/themes";

/**
 * Stands in for a screenshot that cannot be shown, and says why rather than
 * passing a decorative gradient off as evidence (R1.2).
 *
 * Every colour resolves through `useT()`, so the placeholder belongs to the
 * active theme instead of being permanently dark (R2.1, R2.2). `THEME_T` carries
 * the surface and text colours across a theme switch in the shared 500 ms budget
 * (R2.3); the two decorative gradient layers are not colour-transitionable in
 * CSS, so they swap on the same commit, which is inside the same budget.
 *
 * @param {Object} props
 * @param {import("../data/projects").Project} props.project
 * @param {string} [props.reason] Why imagery is unavailable; shown as the label
 */
export function CoverArt({ project, reason = WITHHELD_REASON }) {
  const t = useT();
  const Icon = project.icon;
  const web = project.type === "web";
  const label = reason?.trim() || WITHHELD_REASON;

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 text-center ${THEME_T}`}
      style={{ backgroundColor: t.coverBgHex }}
    >
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 25% 20%, ${rgba(t.accentRgb, 0.28)}, transparent 55%), radial-gradient(circle at 80% 85%, ${rgba(t.indigoRgb, 0.3)}, transparent 55%)`,
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage: `linear-gradient(${t.coverGrid} 1px, transparent 1px), linear-gradient(90deg, ${t.coverGrid} 1px, transparent 1px)`,
          backgroundSize: "28px 28px",
          maskImage: "radial-gradient(circle at 50% 50%, black 20%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(circle at 50% 50%, black 20%, transparent 75%)",
        }}
      />
      <motion.div
        className={`relative grid h-14 w-14 place-items-center rounded-2xl border backdrop-blur ${THEME_T}`}
        style={{
          borderColor: rgba(t.accentRgb, 0.25),
          backgroundColor: rgba(t.accentRgb, 0.08),
          color: t.accent,
          boxShadow: `0 0 40px ${rgba(t.accentRgb, 0.35)}`,
        }}
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        <Icon className="h-6 w-6" />
      </motion.div>
      <p className={`relative mt-5 font-mono text-[10px] uppercase tracking-widest ${THEME_T}`} style={{ color: t.accent }}>
        {project.subtitle}
      </p>
      <p
        className={`relative mt-2 font-semibold tracking-tight ${web ? "text-xl" : "text-lg"} ${THEME_T}`}
        style={{ color: t.coverHeading }}
      >
        {project.title}
      </p>
      <p className={`relative mt-2 max-w-[260px] text-[11px] leading-relaxed ${THEME_T}`} style={{ color: t.coverSub }}>
        {label}
      </p>
      <ul className="relative mt-4 flex max-w-sm flex-wrap justify-center gap-1.5">
        {project.tech.map((tech) => (
          <li key={tech} className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${t.border} ${t.coverChip} ${THEME_T}`}>
            {tech}
          </li>
        ))}
      </ul>
    </div>
  );
}
