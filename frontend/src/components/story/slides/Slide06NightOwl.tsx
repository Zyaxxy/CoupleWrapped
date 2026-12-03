/* ─────────────────────────────────────────────────────────
 * SLIDE 06 STORYBOARD (2 AM Night Owl — Deep Charcoal #18151A)
 * Domain Metaphor: Pixelated 2000s Alarm Clock / Interactive 7x24 Heatmap
 * ───────────────────────────────────────────────────────── */
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp, ChatBubble, DesktopWindow } from "@/components/y2k/DomainArtifacts";
import { useSlideStage } from "@/components/story/useSlideStage";
import { formatHour } from "@/lib/utils";
import type { WrappedReport } from "@/types/wrapped";

const TIMING = [80, 280];
const SPRING = { type: "spring" as const, stiffness: 320, damping: 26 };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Single-hue progressive intensity scale (intuitive: pale = quiet -> hot pink = busiest)
const SCALE_COLORS = ["#EFE9DF", "#FFD6E8", "#FFA6CE", "#FF66AC", "#D91B72"];

function getHeatColor(val: number, maxVal: number): string {
  if (val <= 0 || maxVal <= 0) return SCALE_COLORS[0];
  const ratio = val / maxVal;
  if (ratio <= 0.25) return SCALE_COLORS[1];
  if (ratio <= 0.5) return SCALE_COLORS[2];
  if (ratio <= 0.78) return SCALE_COLORS[3];
  return SCALE_COLORS[4];
}

export function Slide06NightOwl({ report }: { report: WrappedReport }) {
  const stage = useSlideStage(TIMING);
  const prefersReduced = useReducedMotion();

  const { flatMax, peakSlot } = useMemo(() => {
    let max = 1;
    let bestDay = 0;
    let bestHour = report.peak_hour;
    let bestVal = 0;
    report.hourly_heatmap.forEach((row, dIdx) => {
      row.forEach((val, hIdx) => {
        if (val > max) max = val;
        if (val > bestVal) {
          bestVal = val;
          bestDay = dIdx;
          bestHour = hIdx;
        }
      });
    });
    return {
      flatMax: max,
      peakSlot: { day: bestDay, hour: bestHour, count: bestVal },
    };
  }, [report.hourly_heatmap, report.peak_hour]);

  const [activeCell, setActiveCell] = useState<{ day: number; hour: number; count: number } | null>(
    null,
  );
  const inspected = activeCell ?? peakSlot;
  const lateMsg = report.late_night_highlights[0];

  return (
    <div className="y2k-grain relative flex h-full w-full flex-col justify-between gap-3 overflow-y-auto bg-[#18151A] px-5 pb-12 pt-5 text-[#FAF6F0] md:px-9 md:pt-7">
      <div
        aria-hidden="true"
        className="y2k-halftone-light pointer-events-none absolute right-0 top-0 h-44 w-44 opacity-25"
      />

      {/* Header + Alarm Clock Readout */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
        transition={SPRING}
        className="relative z-10 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <AwardStamp
            eyebrow="SLEEP IS OPTIONAL"
            label={`${report.late_night_percent}% LATE-NIGHT TEXTS`}
            bgColor="#8EA8FF"
            iconKind="moon"
          />
          <PixelSticker kind="clock" color="#C8F560" size={34} />
        </div>

        <div className="pt-1">
          <p className="font-mono-nums text-[11px] font-bold uppercase tracking-widest text-[#8EA8FF]">
            PEAK CHAT HOUR (24H RADAR)
          </p>
          <p className="font-display text-[clamp(2.25rem,8vw,3.35rem)] font-extrabold leading-none tracking-tight text-[#C8F560]">
            {formatHour(report.peak_hour)}
          </p>
        </div>
      </motion.div>

      {/* Intuitive Single-Scale 7x24 Activity Heatmap */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
        animate={stage >= 1 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.96 }}
        transition={SPRING}
        className="relative z-10"
        data-interactive="true"
        onClick={(e) => e.stopPropagation()}
      >
        <DesktopWindow
          title="WEEKLY_CHAT_HEATMAP.EXE"
          headerBg="#8EA8FF"
          bodyBg="#FAF6F0"
          bodyClassName="p-3.5 text-[#16141A]"
        >
          {/* Top Legend: Quiet -> Busiest */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-nums text-[10px] font-bold uppercase text-[#4C4652]">
              Darker pink = more messages
            </span>
            <div className="flex items-center gap-1 font-mono-nums text-[9px] font-bold uppercase text-[#4C4652]">
              <span>Quiet</span>
              {SCALE_COLORS.map((c, idx) => (
                <span
                  key={idx}
                  className="inline-block h-2.5 w-2.5 border border-[#16141A]/35"
                  style={{ backgroundColor: c }}
                  aria-hidden="true"
                />
              ))}
              <span>Peak</span>
            </div>
          </div>

          {/* Aligned Hour Axis Labels */}
          <div className="mb-1 flex items-center gap-2">
            <span className="w-8 shrink-0" aria-hidden="true" />
            <div className="grid flex-1 grid-cols-24 font-mono-nums text-[9px] font-bold uppercase text-[#4C4652]">
              <span className="col-span-6 text-left">12am</span>
              <span className="col-span-6 text-left">6am</span>
              <span className="col-span-6 text-left">12pm</span>
              <span className="col-span-5 text-left">6pm</span>
              <span className="col-span-1 text-right">11p</span>
            </div>
          </div>

          {/* 7x24 Grid */}
          <div className="space-y-1">
            {report.hourly_heatmap.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center gap-2">
                <span className="w-8 shrink-0 font-mono-nums text-[10px] font-bold uppercase text-[#16141A]">
                  {DAYS[rIdx]}
                </span>
                <div className="grid flex-1 grid-cols-24 gap-[2px]">
                  {row.map((val, cIdx) => {
                    const isPeak = rIdx === peakSlot.day && cIdx === peakSlot.hour;
                    const isSelected = activeCell?.day === rIdx && activeCell?.hour === cIdx;
                    const cellBg = getHeatColor(val, flatMax);
                    const isDarkCell = val / flatMax > 0.78;
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        onMouseEnter={() => setActiveCell({ day: rIdx, hour: cIdx, count: val })}
                        onFocus={() => setActiveCell({ day: rIdx, hour: cIdx, count: val })}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveCell({ day: rIdx, hour: cIdx, count: val });
                        }}
                        aria-label={`${DAYS[rIdx]} ${formatHour(cIdx)}: ${val} messages`}
                        title={`${DAYS[rIdx]} ${formatHour(cIdx)}: ${val} msgs`}
                        className={`relative h-3.5 transition-transform focus-visible:outline-none ${
                          isSelected
                            ? "z-10 scale-125 border-2 border-[#16141A] ring-2 ring-[#FFE156]"
                            : isPeak
                              ? "border-2 border-[#16141A]"
                              : "border border-[#16141A]/15 hover:scale-110 hover:border-[#16141A]"
                        }`}
                        style={{ backgroundColor: cellBg }}
                      >
                        {isPeak && (
                          <span
                            className={`absolute inset-0 m-auto h-1 w-1 rounded-full ${
                              isDarkCell ? "bg-[#FFE156]" : "bg-[#16141A]"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Live Cell Readout Bar */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t-2 border-[#16141A] pt-2 font-mono-nums text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-[#FFE156] px-1.5 py-0.5 text-[10px] uppercase">
                {activeCell ? "SELECTED" : "BUSIEST SLOT"}
              </span>
              <span>
                {DAYS[inspected.day]} · {formatHour(inspected.hour)}
              </span>
            </span>
            <span className="bg-[#FF7EB6] px-2 py-0.5 text-[#16141A]">
              {inspected.count.toLocaleString()} msgs
            </span>
          </div>
        </DesktopWindow>
      </motion.div>

      {/* After-Midnight Chat Bubble */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 14 }}
        animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={SPRING}
        className="relative z-10"
      >
        {lateMsg ? (
          <ChatBubble
            sender={`AFTER MIDNIGHT · ${lateMsg.sender}`}
            text={`"${lateMsg.text}"`}
            timestamp={new Date(lateMsg.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
            bgColor="#FFE156"
            reactionKind="moon"
          />
        ) : (
          <ChatBubble
            sender="SLEEP SCHEDULE AUDIT"
            text="Shockingly wholesome bedtimes—hardly any 2 AM spirals this year."
            bgColor="#C8F560"
            reactionKind="spark"
          />
        )}
      </motion.div>
    </div>
  );
}
