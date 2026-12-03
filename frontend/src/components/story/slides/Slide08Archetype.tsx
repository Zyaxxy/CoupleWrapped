/* ─────────────────────────────────────────────────────────
 * SLIDE 08 STORYBOARD (Archetype Trading Card — Charcoal #18151A)
 * Domain Metaphor: Collectible 3D Tilt/Flip Trading Card
 * ───────────────────────────────────────────────────────── */
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowsClockwise, SquaresFour } from "@phosphor-icons/react";
import { Tilt3DCard } from "@/components/motion/Tilt3DCard";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { Button } from "@/components/ui/button";
import { useSlideStage } from "@/components/story/useSlideStage";
import { useSound } from "@/lib/sound";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 260];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };

export function Slide08Archetype({
  report,
  onFinishToBento,
}: {
  report: WrappedReport;
  onFinishToBento: () => void;
}) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const { playCelebrate, playPop } = useSound();

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-3 overflow-y-auto bg-[#18151A] px-5 pb-12 pt-5 text-[#FAF6F0] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone-light pointer-events-none absolute inset-0 opacity-20"
      />

      {/* Top Tag */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
        transition={SPRING}
        className="relative z-10 flex items-center justify-between gap-2"
      >
        <span className="border-2 border-[#FAF6F0] bg-[#FF7EB6] px-2.5 py-0.5 font-mono-nums text-[10px] font-bold uppercase tracking-widest text-[#16141A]">
          COLLECTIBLE CARD // #001
        </span>
        <span className="font-mono-nums text-[10px] font-bold uppercase text-[#C8F560]">
          TAP CARD TO FLIP
        </span>
      </motion.div>

      {/* Interactive 3D Tilt + Flip Trading Card */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
        animate={stage >= 1 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.94 }}
        transition={SPRING}
        className="relative z-10 my-auto"
      >
        <div
          data-interactive="true"
          role="button"
          tabIndex={0}
          aria-label={flipped ? "Flip trading card to front" : "Flip trading card to back"}
          onClick={(e) => {
            e.stopPropagation();
            playPop();
            setFlipped((f) => !f);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              playPop();
              setFlipped((f) => !f);
            }
          }}
          className="cursor-pointer outline-none"
        >
          <Tilt3DCard maxTilt={6} className="bg-transparent border-0 shadow-none">
            <motion.div
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 260, damping: 24 }
              }
              style={{ transformStyle: "preserve-3d" }}
              className="relative min-h-[260px] w-full md:min-h-[300px]"
            >
              {/* FRONT FACE */}
              <div
                style={{ backfaceVisibility: "hidden" }}
                className="flex min-h-[260px] w-full flex-col justify-between border-2 border-[#FAF6F0] bg-[#FFE156] p-4 text-[#16141A] shadow-[6px_6px_0px_#FF7EB6] md:min-h-[300px]"
              >
                <div className="flex items-center justify-between border-b-2 border-[#16141A] pb-2">
                  <span className="bg-[#16141A] px-2 py-0.5 font-mono-nums text-[10px] font-bold uppercase text-[#C8F560]">
                    {report.archetype.badge}
                  </span>
                  <span className="font-mono-nums text-[10px] font-bold">
                    {report.year_label} EDITION
                  </span>
                </div>

                {/* Foil Art Box */}
                <div className="my-3 flex flex-col items-center justify-center border-2 border-[#16141A] bg-[#FAF6F0] py-5">
                  <PixelSticker kind="crown" color="#FF7EB6" accent="#C8F560" size={64} />
                  <p className="mt-2 font-mono-nums text-[10px] font-bold uppercase tracking-widest text-[#4C4652]">
                    {report.partner_a_label} × {report.partner_b_label}
                  </p>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight">
                    {report.archetype.title}
                  </h2>
                  <p className="mt-1 font-editorial-note text-xs text-[#16141A]">
                    {report.archetype.tagline}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t-2 border-[#16141A] pt-2 font-mono-nums text-[10px] font-bold uppercase">
                  <span>{report.total_messages.toLocaleString()} MSGS</span>
                  <span className="inline-flex items-center gap-1">
                    <ArrowsClockwise className="h-3 w-3" weight="bold" aria-hidden />
                    FLIP FOR LORE
                  </span>
                </div>
              </div>

              {/* BACK FACE */}
              <div
                style={{
                  backfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                }}
                className="absolute inset-0 flex min-h-[260px] w-full flex-col justify-between border-2 border-[#FAF6F0] bg-[#C8F560] p-4 text-[#16141A] shadow-[6px_6px_0px_#8EA8FF] md:min-h-[300px]"
              >
                <div className="flex items-center justify-between border-b-2 border-[#16141A] pb-2">
                  <span className="font-mono-nums text-[10px] font-bold uppercase">
                    CARD LORE // {report.archetype.title}
                  </span>
                  <ArrowsClockwise className="h-3.5 w-3.5" weight="bold" aria-hidden />
                </div>

                <p className="my-2 font-mono-nums text-xs leading-relaxed text-[#16141A]">
                  {report.archetype.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {report.archetype.traits.map((trait) => (
                    <span
                      key={trait}
                      className="border-2 border-[#16141A] bg-[#FAF6F0] px-2 py-0.5 font-mono-nums text-[10px] font-bold uppercase"
                    >
                      {trait}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t-2 border-[#16141A] pt-2 font-mono-nums text-[10px] font-bold uppercase">
                  <span>STREAK: {report.longest_streak_days}D</span>
                  <span>TAP TO FLIP BACK</span>
                </div>
              </div>
            </motion.div>
          </Tilt3DCard>
        </div>
      </motion.div>

      {/* Open Memory Board CTA */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
        transition={SPRING}
        className="relative z-10"
      >
        <Button
          type="button"
          size="lg"
          onClick={(e) => {
            e.stopPropagation();
            playCelebrate();
            onFinishToBento();
          }}
          className="y2k-btn h-11 w-full gap-2 rounded-none bg-[#FF7EB6] font-display text-xs font-extrabold uppercase tracking-wider text-[#16141A] hover:bg-[#ff94c3]"
        >
          <SquaresFour className="h-4 w-4" weight="bold" aria-hidden />
          Open Memory Board &amp; 9:16 Share
        </Button>
      </motion.div>
    </div>
  );
}
