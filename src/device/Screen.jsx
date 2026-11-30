import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { EASE, SCREEN_T } from "../lib/motion";
import { useT } from "../theme/themes";
import { CoverArt } from "./CoverArt";

/** Loading placeholder shaped like the frame it fills, so the swap is not a jump. */
function Skeleton({ variant }) {
  const t = useT();
  const block = `${t.skeletonBlock} rounded-lg`;
  return (
    <motion.div
      aria-hidden
      className={`absolute inset-0 overflow-hidden ${t.skeletonBase}`}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
    >
      {variant === "web" ? (
        <div className="flex h-full animate-pulse gap-3 p-3">
          <div className="flex w-1/5 flex-col gap-2 pt-1">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`${block} h-2.5`} style={{ width: `${90 - i * 8}%` }} />
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-3">
            <div className={`${block} h-5 w-1/2`} />
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className={`${block} h-14`} />
              ))}
            </div>
            <div className={`${block} flex-1 rounded-xl`} />
          </div>
        </div>
      ) : (
        <div className="flex h-full animate-pulse flex-col gap-3 px-5 pt-16">
          <div className={`${block} h-2.5 w-20 rounded-full`} />
          <div className={`${block} h-6 w-40`} />
          <div className={`${block} mt-2 h-36 rounded-2xl`} />
          <div className="grid grid-cols-4 gap-2.5">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={`${block} aspect-square rounded-xl`} />
            ))}
          </div>
          <div className={`${block} h-24 rounded-2xl`} />
          <div className={`${block} mb-9 mt-auto h-12 rounded-2xl`} />
        </div>
      )}
      <motion.div
        className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12"
        style={{ background: `linear-gradient(90deg, transparent, ${t.shimmer}, transparent)` }}
        animate={{ x: ["0%", "400%"] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.div>
  );
}

/**
 * Cover_Art label for a screenshot the record declares but the browser could not
 * fetch. Distinct from `WITHHELD_REASON`: a broken file is our bug, not a
 * confidentiality decision, so the placeholder must not claim otherwise (R1.1).
 */
export const LOAD_FAILED_REASON = "Screenshot unavailable — the image failed to load";

/**
 * One screenshot, with its own load state.
 *
 * A failed request is a terminal state reached synchronously: the handler warns
 * with the offending source (R1.3) and flips status in the same event, so the
 * next commit swaps the broken `img` for Cover_Art with no timer, no retry and
 * no entrance animation to wait out (R1.4).
 *
 * @param {Object} props
 * @param {import("../data/projects").Screen} props.screen
 * @param {import("../data/projects").Project} props.project
 */
export function Screen({ screen, project }) {
  const t = useT();
  const [status, setStatus] = useState("loading");

  const fail = useCallback((src) => {
    console.warn("[screens] failed:", src);
    setStatus("error");
  }, []);

  // Cached images can settle before React attaches onLoad/onError — check once on
  // mount, routing a cached failure through the same reporting path.
  const imgRef = useCallback(
    (node) => {
      if (!node?.complete) return;
      if (node.naturalWidth > 0) setStatus("loaded");
      else fail(node.currentSrc || screen.src);
    },
    [fail, screen.src],
  );
  const loaded = status === "loaded";

  return (
    <motion.div className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
      <AnimatePresence>{status === "loading" && <Skeleton key="skeleton" variant={project.type} />}</AnimatePresence>
      {status === "error" ? (
        <div className="h-full w-full">
          <CoverArt project={project} reason={LOAD_FAILED_REASON} />
        </div>
      ) : (
        <motion.img
          ref={imgRef}
          src={screen.src}
          alt={screen.alt}
          draggable={false}
          decoding="async"
          onLoad={() => setStatus("loaded")}
          onError={(event) => fail(event.currentTarget.currentSrc || screen.src)}
          className="h-full w-full select-none object-contain"
          style={{ backgroundColor: t.screenLetterbox }}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={loaded ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.96 }}
          transition={SCREEN_T}
        />
      )}
    </motion.div>
  );
}
