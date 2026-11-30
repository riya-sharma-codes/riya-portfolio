import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Lock, RotateCw, Wifi } from "lucide-react";

import { EASE } from "../lib/motion";
import { THEME_T, rgba, useT } from "../theme/themes";

/** Browser chrome bar height, in px — a layout constant `DevicePreview` offsets by. */
export const CHROME_H = 40;

/**
 * Wall clock for the phone status bar.
 *
 * The AM/PM suffix is stripped because iOS does not show one in the status bar,
 * and a 15 s tick keeps the displayed minute from lagging a real one.
 */
function useClock() {
  const format = () =>
    new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?[AP]M$/, "");
  const [time, setTime] = useState(format);
  useEffect(() => {
    const id = setInterval(() => setTime(format()), 15000);
    return () => clearInterval(id);
  }, []);
  return time;
}

/**
 * iOS status bar, Dynamic Island and home indicator for the phone frame.
 *
 * Entirely decorative, so the whole layer is `pointer-events-none` and its
 * contents are hidden from assistive technology — a screen reader announcing a
 * fake battery level would be describing set dressing, not the project.
 */
export function PhoneOverlays() {
  const t = useT();
  const time = useClock();
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-30"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { delay: 0.35, duration: 0.4 } }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
    >
      {/* Status bar */}
      <div
        className="absolute inset-x-0 top-0 grid h-12 grid-cols-[1fr_104px_1fr] items-center pt-1 text-[13px] font-semibold text-white"
        style={{ textShadow: `0 1px 2px ${rgba(t.phoneStatusShadowRgb, 0.25)}` }}
      >
        <span className="text-center tabular-nums">{time}</span>
        <span />
        <span className="flex items-center justify-center gap-1.5">
          <svg viewBox="0 0 18 12" className="h-[10px] w-[16px]" fill="currentColor" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={i * 4.7} y={9 - i * 3} width="3" height={3 + i * 3} rx="0.8" />
            ))}
          </svg>
          <Wifi className="h-3.5 w-3.5" strokeWidth={2.6} />
          <span className="relative flex h-[11px] w-[23px] items-center rounded-[3.5px] border border-white/55 p-[1.5px]">
            <span className="h-full w-[82%] rounded-[1.5px] bg-white" />
            <span className="absolute -right-[3px] top-1/2 h-1 w-[1.5px] -translate-y-1/2 rounded-r bg-white/55" />
          </span>
        </span>
      </div>
      {/* Dynamic Island */}
      <div className="absolute left-1/2 top-[11px] h-[28px] w-[96px] -translate-x-1/2 rounded-full bg-black" />
      {/* Home indicator */}
      <div className="absolute bottom-2 left-1/2 h-[5px] w-28 -translate-x-1/2 rounded-full bg-white/75" />
      {/* Glass reflection */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-transparent to-white/[0.06]" />
    </motion.div>
  );
}

/** Test hook for the lock indicator, which is decorative to assistive tech. */
export const LOCK_TEST_ID = "chrome-lock";

/**
 * The address bar drawn around a web Project_Record.
 *
 * `deployment.isPublic` is the only input to the lock decision — never the
 * presence of a `url` string — so an aspirational or stale address can never be
 * dressed up as a live, secure one (R3.2, R3.3, R3.4). An unreachable
 * deployment shows its label instead, which names what the product is rather
 * than inviting a visit to an address that does not resolve (R3.1).
 *
 * The lock is `aria-hidden` and paired with visible text: a screen reader hears
 * the address or the label, which already carries the meaning the icon encodes.
 *
 * @param {Object} props
 * @param {import("../data/projects").Deployment} props.deployment
 */
export function BrowserChrome({ deployment }) {
  const t = useT();
  const isPublic = Boolean(deployment?.isPublic);
  const text = isPublic ? deployment.url : deployment?.label;

  return (
    <motion.div
      className={`absolute inset-x-0 top-0 z-20 flex items-center gap-3 border-b px-3.5 ${t.chromeBg} ${t.border} ${THEME_T}`}
      style={{ height: CHROME_H }}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0, transition: { delay: 0.3, duration: 0.45, ease: EASE } }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
    >
      <div className="flex shrink-0 gap-1.5" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.chromeDotClose }} />
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.chromeDotMinimise }} />
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.chromeDotZoom }} />
      </div>
      <div className={`hidden shrink-0 items-center gap-1 sm:flex ${t.muted}`} aria-hidden>
        <ChevronLeft className="h-3.5 w-3.5" />
        <ChevronRight className="h-3.5 w-3.5 opacity-50" />
      </div>
      <div
        className={`mx-auto flex h-6 min-w-0 max-w-[72%] flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 font-mono text-[10.5px] ${t.addressBg} ${t.sub} ${THEME_T}`}
      >
        {isPublic && <Lock className="h-3 w-3 shrink-0" style={{ color: t.accent }} aria-hidden data-testid={LOCK_TEST_ID} />}
        <span className="truncate">{text}</span>
      </div>
      <RotateCw className={`h-3.5 w-3.5 shrink-0 ${t.muted}`} aria-hidden />
    </motion.div>
  );
}
