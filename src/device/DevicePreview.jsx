import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Monitor, Smartphone } from "lucide-react";

import { resolveImagery } from "../data/projects";
import { FRAME_T, SCREEN_T, SHOT_MS } from "../lib/motion";
import { THEME_T, rgba, useT } from "../theme/themes";
import { BrowserChrome, CHROME_H, PhoneOverlays } from "./Chrome";
import { CoverArt } from "./CoverArt";
import { Screen } from "./Screen";

/**
 * The device frame around one Project_Record: a browser window for a web
 * record, an iPhone for a mobile one, morphing between the two over `FRAME_T`.
 *
 * Width comes from a `ResizeObserver` on the wrapper rather than a media query,
 * because the frame has to fit whatever column it is dropped into — the sticky
 * desktop aside and, from task 6.3, a deck card.
 *
 * `variant` names which presentation is hosting the frame. It is threaded and
 * reflected onto the root as `data-variant` but does not change layout yet;
 * task 6.3 gives the deck its own sizing. `data-device-preview` is the hook the
 * keyboard layer scopes screenshot arrows to (task 9.4).
 *
 * @param {Object} props
 * @param {import("../data/projects").Project} props.project
 * @param {"desktop" | "deck"} [props.variant] Hosting presentation
 */
export function DevicePreview({ project, variant = "desktop" }) {
  const t = useT();
  const wrapRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(360);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    setContainerWidth(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isWeb = project.type === "web";
  const width = isWeb ? Math.min(containerWidth, 620) : Math.min(containerWidth, 300);
  const height = isWeb ? Math.round(width * 0.66) : Math.round(width * 2.07);

  // Screenshot carousel — index is scoped to the active project so switching restarts at 0.
  const count = project.screens.length;
  const [shot, setShot] = useState({ id: project.id, index: 0 });
  const index = shot.id === project.id ? shot.index : 0;
  const advance = () => setShot({ id: project.id, index: (index + 1) % count });

  useEffect(() => {
    if (count < 2) return undefined;
    const id = setTimeout(() => setShot({ id: project.id, index: (index + 1) % count }), SHOT_MS);
    return () => clearTimeout(id);
  }, [project.id, index, count]);

  useEffect(() => {
    project.screens.forEach(({ src }) => {
      const img = new Image();
      img.src = src;
    });
  }, [project]);

  // One decision point for "is there a screenshot to show": a withheld record
  // carries no screens at all, so the stage reads the Cover_Art branch here
  // rather than dereferencing an absent screen (R1.1, R1.2).
  const imagery = resolveImagery(project, index);

  return (
    <div className="flex flex-col items-center" data-device-preview data-variant={variant}>
      <div ref={wrapRef} className="relative flex w-full justify-center">
        <motion.div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[100px]"
          animate={{ backgroundColor: rgba(isWeb ? t.indigoRgb : t.accentRgb, t.glowAlpha * 2) }}
          transition={{ duration: 0.8 }}
        />

        <motion.div
          className="relative"
          initial={false}
          animate={{ width, height }}
          transition={FRAME_T}
          role="region"
          aria-label={`${project.title} preview (${isWeb ? "web browser" : "iPhone"})`}
        >
          <AnimatePresence>
            {!isWeb && (
              <motion.div
                key="hardware"
                aria-hidden
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.35 } }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
              >
                <span className="absolute -left-[3px] top-[18%] h-7 w-[3px] rounded-l-sm" style={{ backgroundColor: t.phoneButton }} />
                <span className="absolute -left-[3px] top-[26%] h-12 w-[3px] rounded-l-sm" style={{ backgroundColor: t.phoneButton }} />
                <span className="absolute -left-[3px] top-[35%] h-12 w-[3px] rounded-l-sm" style={{ backgroundColor: t.phoneButton }} />
                <span className="absolute -right-[3px] top-[28%] h-20 w-[3px] rounded-r-sm" style={{ backgroundColor: t.phoneButton }} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Chassis */}
          <motion.div
            className="relative h-full w-full overflow-hidden"
            initial={false}
            animate={{ borderRadius: isWeb ? 14 : 52, padding: isWeb ? 1 : 11 }}
            transition={FRAME_T}
            style={{
              boxShadow: isWeb
                ? `0 40px 80px -30px ${rgba(t.chassisShadowRgb, 0.55)}, 0 0 0 1px ${rgba(t.indigoRgb, 0.08)}`
                : `inset 0 0 0 1px ${rgba(t.phoneEdgeRgb, 0.09)}, 0 0 0 1px ${rgba(t.phoneWellRgb, 0.6)}, 0 50px 100px -30px ${rgba(t.chassisShadowRgb, 0.8)}`,
            }}
          >
            <motion.div
              aria-hidden
              className="absolute inset-0"
              style={{ background: `linear-gradient(145deg,${t.phoneSkinHi} 0%,${t.phoneSkinMid} 28%,${t.phoneSkinLow} 62%,${t.phoneSkinRim} 100%)` }}
              initial={false}
              animate={{ opacity: isWeb ? 0 : 1 }}
              transition={FRAME_T}
            />
            <motion.div
              aria-hidden
              className="absolute inset-0"
              style={{ background: t.borderHex }}
              initial={false}
              animate={{ opacity: isWeb ? 1 : 0 }}
              transition={FRAME_T}
            />

            {/* Screen */}
            <motion.div
              className="relative h-full w-full overflow-hidden"
              initial={false}
              animate={{ borderRadius: isWeb ? 13 : 41 }}
              transition={FRAME_T}
              style={{ background: t.screenHex }}
            >
              <AnimatePresence initial={false}>
                {isWeb && <BrowserChrome key="chrome" deployment={project.deployment} />}
              </AnimatePresence>

              <motion.div
                className="absolute inset-x-0 bottom-0 overflow-hidden"
                initial={false}
                animate={{ top: isWeb ? CHROME_H : 0 }}
                transition={FRAME_T}
              >
                <AnimatePresence initial={false}>
                  <motion.div
                    key={project.id}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={SCREEN_T}
                  >
                    {imagery.kind === "screenshot" ? (
                      <button
                        type="button"
                        onClick={advance}
                        disabled={count < 2}
                        aria-label={count > 1 ? `Screenshot ${index + 1} of ${count}. Show next` : imagery.screen.alt}
                        className="absolute inset-0 cursor-pointer outline-none disabled:cursor-default"
                      >
                        <AnimatePresence initial={false}>
                          <Screen key={imagery.screen.src} screen={imagery.screen} project={project} />
                        </AnimatePresence>
                      </button>
                    ) : (
                      <CoverArt project={project} reason={imagery.reason} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.div>

              <AnimatePresence>{!isWeb && <PhoneOverlays key="phone-ui" />}</AnimatePresence>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* Caption */}
      <div className={`mt-7 flex items-center gap-2.5 font-mono text-[11px] ${t.muted} ${THEME_T}`}>
        {isWeb ? <Monitor className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
        <span>
          previewing <span style={{ color: t.accent }}>./{project.id}</span>
        </span>
        {count > 1 && (
          <span className="flex items-center gap-1" aria-hidden>
            <span className="opacity-50">·</span>
            {project.screens.map((s, i) => (
              <span
                key={s.src}
                className="h-1 rounded-full transition-all duration-500"
                style={{ width: i === index ? 12 : 4, background: i === index ? t.accent : rgba(t.accentRgb, 0.25) }}
              />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
