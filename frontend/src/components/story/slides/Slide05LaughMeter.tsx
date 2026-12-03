/* ─────────────────────────────────────────────────────────
 * SLIDE 05 STORYBOARD (Laughs & Top Emoji — Bubblegum Rose #FF7EB6)
 * Identity Hook: "Serial Gigglers" + die-cut emoji sticker board
 * ───────────────────────────────────────────────────────── */
import { motion, useReducedMotion } from "motion/react";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 260];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide05LaughMeter({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();
  const topEmoji = report.top_emojis[0];

  const laughWinner =
    report.laugh_stats.partner_a_laughs >= report.laugh_stats.partner_b_laughs
      ? report.partner_a_label
      : report.partner_b_label;

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-4 overflow-y-auto bg-[#FF7EB6] px-5 pb-12 pt-5 text-[#16141A] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute right-0 top-0 h-44 w-44 opacity-35"
      />

      {/* Laugh Hero */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.95 }}
        animate={stage >= 1 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
        transition={SPRING}
        className="relative z-10 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <AwardStamp
            eyebrow="CHIEF GIGGLE OFFICER"
            label={laughWinner}
            bgColor="#C8F560"
            iconKind="trophy"
          />
          <PixelSticker kind="heart" color="#FFE156" size={34} />
        </div>

        <p className="mt-2 font-mono-nums text-xs font-bold uppercase tracking-widest text-[#16141A]/85">
          CERTIFIED LAUGHS SENT
        </p>
        <div className="font-display text-[clamp(3.25rem,12vw,4.35rem)] font-extrabold leading-none tracking-tighter text-[#16141A]">
          <RollingNumber value={report.laugh_stats.total_laughs} delay={120} />
        </div>
        <p className="font-mono-nums text-xs font-bold">
          {report.partner_a_label}: {report.laugh_stats.partner_a_laughs} ·{" "}
          {report.partner_b_label}: {report.laugh_stats.partner_b_laughs}
        </p>

        {/* Breakdown Pills directly on canvas */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {report.laugh_stats.breakdown.slice(0, 4).map((b) => (
            <div
              key={b.label}
              className="flex items-center justify-between border-2 border-[#16141A] bg-[#FAF6F0] px-3 py-1.5 font-mono-nums text-xs shadow-[2px_2px_0px_#16141A]"
            >
              <span className="truncate font-bold">{b.label}</span>
              <span className="ml-2 bg-[#FFE156] px-1.5 font-bold">{b.count}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Top Emoji Sticker & Per-Partner Favorites */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
        transition={SPRING}
        className="relative z-10 space-y-2.5"
      >
        {topEmoji && (
          <div className="y2k-box flex items-center justify-between bg-[#FFE156] px-4 py-3">
            <div>
              <p className="font-mono-nums text-[10px] font-bold uppercase tracking-widest">
                #1 COUPLE EMOJI
              </p>
              <p className="font-display text-lg font-extrabold">
                Sent {topEmoji.count.toLocaleString()} times
              </p>
            </div>
            <span
              className="border-2 border-[#16141A] bg-[#FAF6F0] px-3 py-1 text-4xl shadow-[3px_3px_0px_#16141A]"
              aria-label={`Top emoji ${topEmoji.emoji}`}
            >
              {topEmoji.emoji}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          {[report.partner_a, report.partner_b].map((p, idx) => (
            <div
              key={p.label}
              className="border-2 border-[#16141A] bg-[#FAF6F0] p-2.5 shadow-[3px_3px_0px_#16141A]"
            >
              <p
                className={`mb-1.5 truncate px-1.5 py-0.5 font-mono-nums text-[10px] font-bold uppercase ${
                  idx === 0 ? "bg-[#C8F560]" : "bg-[#8EA8FF]"
                }`}
              >
                {p.label}&apos;s top
              </p>
              <div className="flex flex-wrap gap-1">
                {p.top_emojis.length > 0 ? (
                  p.top_emojis.slice(0, 3).map((e) => (
                    <span
                      key={e.emoji}
                      className="inline-flex items-center gap-1 border border-[#16141A] bg-[#EFE9DF] px-1.5 py-0.5 font-mono-nums text-[10px] font-bold"
                    >
                      <span>{e.emoji}</span>
                      <span>{e.count}</span>
                    </span>
                  ))
                ) : (
                  <span className="font-mono-nums text-[10px] text-[#4C4652]">No emojis</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
