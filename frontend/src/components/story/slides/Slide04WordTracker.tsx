/* ─────────────────────────────────────────────────────────
 * SLIDE 04 STORYBOARD (Word & Apology Index — Butter Yellow #FFE156)
 * Identity Hook: "Apology Tour" + direct-on-canvas word race
 * ───────────────────────────────────────────────────────── */
import { motion, useReducedMotion } from "motion/react";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 280];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide04WordTracker({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();

  const words = report.word_comparisons.slice(0, 5);
  const heroWord =
    report.word_comparisons.find((w) => w.phrase.toLowerCase() === "sorry") ?? words[0];

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-4 overflow-y-auto bg-[#FFE156] px-5 pb-12 pt-5 text-[#16141A] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute left-0 top-0 h-36 w-36 opacity-35"
      />

      {/* Award + Giant Word Hero */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
        transition={SPRING}
        className="relative z-10 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <AwardStamp
            eyebrow="SIGNATURE CATCHPHRASE"
            label={
              heroWord?.phrase.toLowerCase() === "sorry"
                ? `APOLOGY TOUR ${report.year_label}`
                : `"${heroWord?.phrase ?? "LOVE YOU"}" ERA`
            }
            bgColor="#FF7EB6"
            iconKind="spark"
          />
          <PixelSticker kind="heart" color="#FF7EB6" size={34} />
        </div>

        {heroWord ? (
          <div>
            <p className="mt-2 font-mono-nums text-xs font-bold uppercase tracking-widest text-[#16141A]/80">
              TIMES YOU SAID &ldquo;{heroWord.phrase}&rdquo;
            </p>
            <div className="font-display text-[clamp(3.25rem,12vw,4.35rem)] font-extrabold leading-none tracking-tighter">
              <RollingNumber value={heroWord.total} delay={150} />
            </div>
            <p className="mt-1 font-mono-nums text-xs font-bold text-[#16141A]">
              {report.partner_a_label}: {heroWord.partner_a_count}× · {report.partner_b_label}:{" "}
              {heroWord.partner_b_count}×
            </p>
          </div>
        ) : (
          <h2 className="font-display text-3xl font-extrabold">Your Sweet Nothings</h2>
        )}
      </motion.div>

      {/* Word Scoreboard directly on Butter Yellow canvas */}
      <div className="relative z-10 space-y-2.5">
        <div className="flex items-center justify-between font-mono-nums text-[10px] font-bold uppercase tracking-wider">
          <span className="truncate bg-[#FF7EB6] px-1.5 py-0.5 border border-[#16141A]">
            {report.partner_a_label}
          </span>
          <span className="truncate bg-[#C8F560] px-1.5 py-0.5 border border-[#16141A]">
            {report.partner_b_label}
          </span>
        </div>

        {words.map((w, idx) => {
          const maxVal = Math.max(1, w.total);
          const aWidth = Math.round((w.partner_a_count / maxVal) * 100);
          const bWidth = Math.round((w.partner_b_count / maxVal) * 100);
          return (
            <motion.div
              key={w.phrase}
              initial={prefersReduced ? false : { opacity: 0, x: 14 }}
              animate={stage >= 2 ? { opacity: 1, x: 0 } : { opacity: 0, x: 14 }}
              transition={{ ...SPRING, delay: prefersReduced ? 0 : idx * 0.05 }}
              className="border-2 border-[#16141A] bg-[#FAF6F0] px-3 py-2 shadow-[3px_3px_0px_#16141A]"
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-display font-extrabold capitalize">
                  &ldquo;{w.phrase}&rdquo;
                </span>
                <span className="shrink-0 font-mono-nums text-[11px] font-bold">
                  {w.partner_a_count} / {w.partner_b_count}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden border border-[#16141A] bg-[#EFE9DF]">
                <motion.div
                  initial={prefersReduced ? false : { width: 0 }}
                  animate={stage >= 2 ? { width: `${aWidth}%` } : { width: 0 }}
                  transition={{ duration: 0.6, delay: 0.08 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-[#FF7EB6]"
                />
                <motion.div
                  initial={prefersReduced ? false : { width: 0 }}
                  animate={stage >= 2 ? { width: `${bWidth}%` } : { width: 0 }}
                  transition={{ duration: 0.6, delay: 0.08 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-[#C8F560]"
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
