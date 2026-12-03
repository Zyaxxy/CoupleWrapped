import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { DownloadSimple, Eye, EyeSlash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tilt3DCard } from "@/components/motion/Tilt3DCard";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { AwardStamp, ThermalReceipt } from "@/components/y2k/DomainArtifacts";
import { formatDuration, formatHour } from "@/lib/utils";
import { useSound } from "@/lib/sound";
import type { WrappedReport } from "@/types/wrapped";

export function ShareCardPreview({ report }: { report: WrappedReport }) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hideQuotes, setHideQuotes] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { playPop, playTap } = useSound();

  const total = Math.max(1, report.total_messages);
  const pctA = Math.round((report.partner_a.message_count / total) * 100);
  const pctB = 100 - pctA;
  const topEmoji = report.top_emojis[0];

  const handleDownload = async () => {
    if (!cardRef.current || downloading) return;
    setDownloading(true);
    playPop();
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 3, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `couple-wrapped-9x16-${report.year_label.toLowerCase().replace(/\s+/g, "-")}.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center space-y-4">
      <div className="flex w-full max-w-[420px] flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 font-mono-nums text-xs font-bold text-[#16141A]">
          <Switch
            checked={hideQuotes}
            onCheckedChange={(v) => {
              playTap();
              setHideQuotes(v);
            }}
          />
          {hideQuotes ? (
            <EyeSlash className="h-4 w-4 text-[#E5484D]" weight="bold" aria-hidden />
          ) : (
            <Eye className="h-4 w-4 text-[#16141A]" weight="bold" aria-hidden />
          )}
          <span>Hide quote</span>
        </label>

        <Button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="y2k-btn h-10 gap-2 rounded-none bg-[#C8F560] px-4 font-mono-nums text-xs font-bold uppercase text-[#16141A] hover:bg-[#d8fa82]"
        >
          <DownloadSimple className="h-4 w-4" weight="bold" aria-hidden />
          {downloading ? "Saving…" : "Save 9:16 Card"}
        </Button>
      </div>

      {/* 9:16 Export-First Instagram Story Keepsake */}
      <Tilt3DCard maxTilt={3} className="border-0 bg-transparent shadow-none">
        <div
          ref={cardRef}
          className="y2k-grain relative flex aspect-[9/16] w-full max-w-[420px] flex-col justify-between overflow-hidden border-2 border-[#16141A] bg-[#FF7EB6] p-5 text-[#16141A] shadow-[6px_6px_0px_#16141A]"
        >
          <div
            aria-hidden="true"
            className="y2k-halftone pointer-events-none absolute right-0 top-0 h-40 w-40 opacity-35"
          />

          <div className="relative z-10 flex items-start justify-between gap-2">
            <AwardStamp
              eyebrow={`${report.year_label} ARCHETYPE`}
              label={report.archetype.title}
              bgColor="#FFE156"
              iconKind="crown"
            />
            <PixelSticker kind="heart" color="#C8F560" size={34} animateFloat={false} />
          </div>

          <div className="relative z-10">
            <h3 className="truncate font-display text-3xl font-extrabold tracking-tight">
              {report.partner_a_label} &amp; {report.partner_b_label}
            </h3>
            <p className="mt-0.5 font-editorial-note text-xs text-[#16141A]">
              {report.archetype.tagline}
            </p>
          </div>

          <div className="relative z-10">
            <ThermalReceipt
              headerLabel={`COUPLE WRAPPED // ${report.year_label}`}
              footerLabel={`${report.platforms.join(" + ").toUpperCase()} KEEPSAKE`}
            >
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">TOTAL MESSAGES</span>
                  <span className="font-bold">{report.total_messages.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">TEXT SPLIT</span>
                  <span className="font-bold">
                    {pctA}% / {pctB}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">ACTIVE / GHOSTED DAYS</span>
                  <span className="font-bold">
                    {report.days_talked}D · {report.ghosted_days}D GHOSTED
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">BEST STREAK</span>
                  <span className="font-bold">{report.longest_streak_days} DAYS</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">LATE REPLIES (30M+)</span>
                  <span className="font-bold">
                    {report.partner_a_label} {report.partner_a.late_replies_count}× ·{" "}
                    {report.partner_b_label} {report.partner_b.late_replies_count}×
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">REPLY SPEED</span>
                  <span className="font-bold">
                    {formatDuration(report.partner_a.median_reply_seconds)} ·{" "}
                    {formatDuration(report.partner_b.median_reply_seconds)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4C4652]">PEAK HOUR / TOP EMOJI</span>
                  <span className="font-bold">
                    {formatHour(report.peak_hour)} · {topEmoji ? `${topEmoji.emoji}×${topEmoji.count}` : "♡"}
                  </span>
                </div>
                {!hideQuotes && report.funny_moments.longest_monologue && (
                  <div className="border-t border-dashed border-[#16141A]/30 pt-1.5">
                    <p className="line-clamp-2 font-editorial-note text-[11px] text-[#16141A]">
                      &ldquo;{report.funny_moments.longest_monologue.preview}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            </ThermalReceipt>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t-2 border-[#16141A] bg-[#FAF6F0] px-3 py-1.5 font-mono-nums text-[9px] font-bold uppercase tracking-widest">
            <span>COUPLE WRAPPED</span>
            <span>9:16 STORY EDITION</span>
          </div>
        </div>
      </Tilt3DCard>
    </div>
  );
}
