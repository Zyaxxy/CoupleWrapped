/* ─────────────────────────────────────────────────────────
 * SLIDE 01 STORYBOARD (Cover & Instant Stat — Warm Cream #FAF6F0)
 * TTFS < 3s: Real punchy stat appears immediately on Slide 01!
 * ───────────────────────────────────────────────────────── */
import { motion, useReducedMotion } from "motion/react";
import { PolaroidFrame } from "@/components/motion/PolaroidFrame";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import { formatShortDate } from "@/lib/utils";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [60, 200, 380];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide01Cover({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-4 overflow-y-auto bg-[#FAF6F0] px-5 pb-12 pt-5 text-[#16141A] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute right-0 top-0 h-44 w-44 opacity-50"
      />

      {/* Top Tag + Pixel Sticker */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
        transition={SPRING}
        className="relative z-10 flex items-center justify-between gap-2"
      >
        <span className="border-2 border-[#16141A] bg-[#C8F560] px-2.5 py-1 font-mono-nums text-[11px] font-bold uppercase tracking-wider shadow-[2px_2px_0px_#16141A]">
          {report.year_label} // {report.platforms.join(" + ")}
        </span>
        <PixelSticker kind="cassette" color="#FF7EB6" accent="#FFE156" size={38} />
      </motion.div>

      {/* Couple Names + Immediate Punchy Stat */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 14 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={SPRING}
        className="relative z-10 space-y-3"
      >
        <h2 className="font-display text-[clamp(2rem,8vw,2.75rem)] font-extrabold leading-[0.98] tracking-tight text-[#16141A]">
          <span className="block truncate">{report.partner_a_label}</span>
          <span className="inline-block border-2 border-[#16141A] bg-[#FF7EB6] px-2 py-0.5 text-2xl shadow-[3px_3px_0px_#16141A]">
            &amp;
          </span>{" "}
          <span className="inline-block max-w-full truncate align-bottom">
            {report.partner_b_label}
          </span>
        </h2>

        {/* Instant First Stat (TTFS < 3s) directly on canvas */}
        <div className="pt-1">
          <p className="font-mono-nums text-[11px] font-bold uppercase tracking-widest text-[#4C4652]">
            TOTAL MESSAGES EXCHANGED
          </p>
          <div className="font-display text-[clamp(3.25rem,12vw,4.5rem)] font-extrabold leading-none tracking-tighter text-[#16141A]">
            <RollingNumber value={report.total_messages} delay={180} />
          </div>
          <p className="mt-1 font-mono-nums text-xs font-bold text-[#4C4652]">
            Across <span className="bg-[#FFE156] px-1 text-[#16141A]">{report.days_talked}</span> active
            days ({formatShortDate(report.date_start)} – {formatShortDate(report.date_end)})
          </p>
        </div>
      </motion.div>

      {/* Taped Polaroid + Award Hook */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
        animate={stage >= 3 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.94 }}
        transition={SPRING}
        className="relative z-10 flex items-end justify-between gap-3"
      >
        <div className="w-[62%] max-w-[260px]">
          <PolaroidFrame
            src="/scrapbook/polaroid-memories.jpg"
            alt="Scrapbook polaroid frames"
            caption={`chapter ${report.year_label}`}
            tapeColor="#FFE156"
            tiltDeg={-2}
            aspectClass="aspect-[16/10]"
          />
        </div>

        <div className="flex flex-col items-end gap-2 pb-1">
          <PixelSticker kind="heart" color="#FF7EB6" size={34} />
          <AwardStamp
            eyebrow="STATUS"
            label="CO-STARS"
            bgColor="#C8F560"
            iconKind="spark"
          />
        </div>
      </motion.div>
    </div>
  );
}
