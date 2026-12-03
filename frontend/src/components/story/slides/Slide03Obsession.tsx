/* ─────────────────────────────────────────────────────────
 * SLIDE 03 STORYBOARD (Who Texts More — Periwinkle Sky #8EA8FF)
 * Identity Hooks: "The Certified Yapper" & "No-Chill Texter"
 * ───────────────────────────────────────────────────────── */
import { motion, useReducedMotion } from "motion/react";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import { formatDuration } from "@/lib/utils";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 260, 440];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide03Obsession({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();

  const total = Math.max(1, report.total_messages);
  const pctA = Math.round((report.partner_a.message_count / total) * 100);
  const pctB = 100 - pctA;

  const yapper =
    report.partner_a.message_count >= report.partner_b.message_count
      ? report.partner_a
      : report.partner_b;
  const yapperPct = Math.max(pctA, pctB);

  const fastestTexter =
    report.partner_a.median_reply_seconds <= report.partner_b.median_reply_seconds
      ? report.partner_a
      : report.partner_b;

  const lateReplier =
    report.partner_a.late_replies_count !== report.partner_b.late_replies_count
      ? report.partner_a.late_replies_count > report.partner_b.late_replies_count
        ? report.partner_a
        : report.partner_b
      : report.partner_a.slowest_reply_seconds >= report.partner_b.slowest_reply_seconds
        ? report.partner_a
        : report.partner_b;

  const dtChamp =
    report.partner_a.max_double_text_streak >= report.partner_b.max_double_text_streak
      ? report.partner_a
      : report.partner_b;

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-4 overflow-y-auto bg-[#8EA8FF] px-5 pb-12 pt-5 text-[#16141A] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute right-0 top-12 h-40 w-40 opacity-35"
      />

      {/* Award Header */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
        transition={SPRING}
        className="relative z-10 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <AwardStamp
            eyebrow="THE CERTIFIED YAPPER"
            label={`${yapper.label} (${yapperPct}%)`}
            bgColor="#FFE156"
            iconKind="trophy"
          />
          <PixelSticker kind="chat" color="#C8F560" size={34} />
        </div>
        <h2 className="font-display text-3xl font-extrabold leading-none tracking-tight">
          Who Keeps the Chat Alive
        </h2>
      </motion.div>

      {/* Direct-on-Canvas Bar Race (No nested card) */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
        animate={stage >= 1 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.96 }}
        transition={SPRING}
        className="relative z-10 space-y-2"
      >
        <div className="flex items-baseline justify-between gap-2 font-mono-nums text-xs font-bold">
          <span className="truncate border-2 border-[#16141A] bg-[#FF7EB6] px-2 py-0.5">
            {report.partner_a_label} · {pctA}%
          </span>
          <span className="truncate border-2 border-[#16141A] bg-[#C8F560] px-2 py-0.5">
            {pctB}% · {report.partner_b_label}
          </span>
        </div>

        <div className="flex h-8 w-full overflow-hidden border-2 border-[#16141A] bg-[#FAF6F0] shadow-[4px_4px_0px_#16141A]">
          <motion.div
            initial={prefersReduced ? false : { width: "50%" }}
            animate={stage >= 1 ? { width: `${pctA}%` } : { width: "50%" }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="h-full border-r-2 border-[#16141A] bg-[#FF7EB6]"
          />
          <motion.div
            initial={prefersReduced ? false : { width: "50%" }}
            animate={stage >= 1 ? { width: `${pctB}%` } : { width: "50%" }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="h-full bg-[#C8F560]"
          />
        </div>

        <div className="flex justify-between font-mono-nums text-[11px] font-bold text-[#16141A]">
          <span>{report.partner_a.message_count.toLocaleString()} texts</span>
          <span>{report.partner_b.message_count.toLocaleString()} texts</span>
        </div>
      </motion.div>

      {/* Award 2: Fastest vs Who Replies Late the Most */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
        transition={SPRING}
        className="relative z-10 space-y-2.5"
      >
        <div className="y2k-box bg-[#FAF6F0] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="bg-[#C8F560] px-2 py-0.5 font-mono-nums text-[10px] font-bold uppercase">
              NO-CHILL TEXTER (FASTEST)
            </span>
            <PixelSticker kind="bolt" color="#FFE156" size={22} animateFloat={false} />
          </div>
          <p className="mt-1 truncate font-display text-lg font-extrabold">
            {fastestTexter.label} ·{" "}
            <span className="bg-[#FFE156] px-1 font-mono-nums">
              {formatDuration(fastestTexter.median_reply_seconds)}
            </span>{" "}
            median
          </p>
          <p className="mt-0.5 font-mono-nums text-[10px] text-[#4C4652]">
            Double-text record: {dtChamp.label} ({dtChamp.max_double_text_streak} in a row)
          </p>
        </div>

        <div className="y2k-box-sm flex items-center justify-between gap-3 bg-[#FFE156] px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider">
              REPLIES LATE THE MOST // {lateReplier.label}
            </p>
            <p className="font-display text-sm font-extrabold">
              {lateReplier.late_replies_count}× late (30m+) · max wait{" "}
              {formatDuration(lateReplier.slowest_reply_seconds)}
            </p>
            <p className="font-mono-nums text-[10px] text-[#16141A]/80">
              {report.partner_a_label}: {report.partner_a.late_replies_count}× ·{" "}
              {report.partner_b_label}: {report.partner_b.late_replies_count}×
            </p>
          </div>
          <PixelSticker kind="ghost" color="#FAF6F0" size={32} animateFloat={false} />
        </div>
      </motion.div>
    </div>
  );
}
