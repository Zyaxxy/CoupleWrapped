/* ─────────────────────────────────────────────────────────
 * SLIDE 02 STORYBOARD (Volume & Receipts — Matcha Lime #C8F560)
 * Domain Metaphor: Thermal Receipt with zigzag torn edges
 * ───────────────────────────────────────────────────────── */
import { motion, useReducedMotion } from "motion/react";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp, ThermalReceipt } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 260, 440];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide02BigPicture({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();
  const novelPages = Math.max(1, Math.round(report.total_words / 250));

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-4 overflow-y-auto bg-[#C8F560] px-5 pb-12 pt-5 text-[#16141A] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute bottom-10 left-0 h-44 w-44 opacity-35"
      />

      {/* Massive Hero Stat */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
        transition={SPRING}
        className="relative z-10"
      >
        <div className="flex items-start justify-between gap-2">
          <AwardStamp
            eyebrow="STREAK RECORD"
            label={`${report.longest_streak_days} DAYS STRAIGHT`}
            bgColor="#FFE156"
            iconKind="bolt"
          />
          <PixelSticker kind="spark" color="#FF7EB6" size={34} />
        </div>

        <p className="mt-3 font-mono-nums text-xs font-bold uppercase tracking-widest text-[#16141A]/80">
          TOTAL WORDS TYPED TOGETHER
        </p>
        <div className="font-display text-[clamp(3.25rem,12vw,4.35rem)] font-extrabold leading-[0.95] tracking-tighter text-[#16141A]">
          <RollingNumber value={report.total_words} delay={120} />
        </div>
      </motion.div>

      {/* Thermal Receipt Artifact */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 20 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={SPRING}
        className="relative z-10"
      >
        <ThermalReceipt
          headerLabel={`RECEIPT #${report.year_label} // ARCHIVE`}
          footerLabel={`${novelPages} NOVEL PAGES WRITTEN`}
        >
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[#4C4652]">MESSAGES SENT</span>
              <span className="font-bold">{report.total_messages.toLocaleString()}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4C4652]">ACTIVE / GHOSTED DAYS</span>
              <span className="font-bold">
                {report.days_talked}d talked · {report.ghosted_days}d ghosted
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4C4652]">BEST STREAK</span>
              <span className="truncate font-bold">{report.longest_streak_range}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#4C4652]">LONGEST DRY SPELL</span>
              <span className="truncate font-bold">
                {report.longest_ghost_streak_days > 0
                  ? `${report.longest_ghost_streak_days}d (${report.longest_ghost_streak_range})`
                  : "0d — inseparable"}
              </span>
            </div>
            <div className="border-t border-dashed border-[#16141A]/30 pt-1.5">
              <div className="flex justify-between gap-2">
                <span className="font-bold">PEAK DAY ({report.peak_day.date})</span>
                <span className="bg-[#FF7EB6] px-1.5 font-bold">
                  {report.peak_day.count.toLocaleString()} MSGS
                </span>
              </div>
              {report.peak_day.sample_quote && (
                <p className="mt-1 line-clamp-2 font-editorial-note text-[11px] text-[#4C4652]">
                  &ldquo;{report.peak_day.sample_quote.text}&rdquo; —{" "}
                  <span className="font-bold not-italic text-[#16141A]">
                    {report.peak_day.sample_quote.sender}
                  </span>
                </p>
              )}
            </div>
          </div>
        </ThermalReceipt>
      </motion.div>
    </div>
  );
}
