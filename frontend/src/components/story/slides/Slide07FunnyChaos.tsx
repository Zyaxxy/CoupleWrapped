/* ─────────────────────────────────────────────────────────
 * SLIDE 07 STORYBOARD (Chaos & Receipts — Warm Cream #FAF6F0)
 * Domain Metaphor: iMessage/WhatsApp Chat Bubbles + Reaction Stickers
 * ───────────────────────────────────────────────────────── */
import { motion, useReducedMotion } from "motion/react";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp, ChatBubble } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import { formatDuration } from "@/lib/utils";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 280];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide07FunnyChaos({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();
  const { most_chaotic_minute, longest_monologue, fastest_reply, slowest_reply } =
    report.funny_moments;

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-3 overflow-y-auto bg-[#FAF6F0] px-5 pb-12 pt-5 text-[#16141A] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute bottom-12 right-0 h-40 w-40 opacity-45"
      />

      {/* Chaos Title */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
        transition={SPRING}
        className="relative z-10 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <AwardStamp
            eyebrow={slowest_reply ? `LATE RECORD: ${formatDuration(slowest_reply.seconds)}` : "UNHINGED ARCHIVE"}
            label={
              fastest_reply
                ? `FASTEST: ${formatDuration(fastest_reply.seconds)} (${fastest_reply.responder})`
                : "CHAOS CHAMPIONS"
            }
            bgColor="#C8F560"
            iconKind="bolt"
          />
          <PixelSticker kind="chat" color="#FF7EB6" size={34} />
        </div>

        <h2 className="font-display text-3xl font-extrabold leading-[0.98] tracking-tight">
          {most_chaotic_minute
            ? `${most_chaotic_minute.message_count} texts in 60 seconds`
            : "Peak Chaotic Moments"}
        </h2>
      </motion.div>

      {/* Live Chat Bubble Replay directly on canvas */}
      {most_chaotic_minute && (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          transition={SPRING}
          className="relative z-10 space-y-2"
        >
          {most_chaotic_minute.messages.slice(0, 4).map((m, idx) => {
            const isA = m.sender === report.partner_a_label;
            return (
              <motion.div
                key={idx}
                initial={prefersReduced ? false : { opacity: 0, x: isA ? -10 : 10 }}
                animate={stage >= 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: isA ? -10 : 10 }}
                transition={{ ...SPRING, delay: prefersReduced ? 0 : idx * 0.07 }}
              >
                <ChatBubble
                  sender={m.sender}
                  text={m.text}
                  align={isA ? "left" : "right"}
                  bgColor={isA ? "#FF7EB6" : "#C8F560"}
                  reactionKind={idx === 2 ? "heart" : idx === 3 ? "spark" : undefined}
                />
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Longest Monologue Callout */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 14 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={SPRING}
        className="relative z-10"
      >
        {longest_monologue ? (
          <div className="border-2 border-[#16141A] bg-[#FFE156] p-3 shadow-[4px_4px_0px_#16141A]">
            <div className="flex items-center justify-between gap-2 font-mono-nums text-[10px] font-bold uppercase">
              <span className="truncate">NOVELIST // {longest_monologue.sender}</span>
              <span className="shrink-0 border border-[#16141A] bg-[#FAF6F0] px-1.5 py-0.5">
                {longest_monologue.word_count} WORDS
              </span>
            </div>
            <p className="mt-1 line-clamp-2 font-editorial-note text-xs text-[#16141A]">
              &ldquo;{longest_monologue.preview}&rdquo;
            </p>
          </div>
        ) : (
          <div className="border-2 border-[#16141A] bg-[#8EA8FF] p-3 font-mono-nums text-xs font-bold shadow-[4px_4px_0px_#16141A]">
            Short, punchy, zero wasted syllables—true efficiency.
          </div>
        )}
      </motion.div>
    </div>
  );
}
