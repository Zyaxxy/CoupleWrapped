import { useState } from "react";
import {
  ArrowsClockwise,
  Disc,
  Lock,
  LockOpen,
  Pause,
  Play,
  SlidersHorizontal,
  SpeakerHigh,
  SpeakerX,
} from "@phosphor-icons/react";
import { TrackSwitcherModal } from "@/components/music/TrackSwitcherModal";
import { CHAPTER_LABELS } from "@/lib/musicCatalog";
import { useMusic } from "@/lib/music";
import { useSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

interface MiniNowPlayingBarProps {
  variant?: "dark" | "light";
  className?: string;
  onModalOpenChange?: (open: boolean) => void;
}

export function MiniNowPlayingBar({
  variant = "dark",
  className,
  onModalOpenChange,
}: MiniNowPlayingBarProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const {
    activeChapter,
    activeAssignment,
    currentTrack,
    musicPlaying,
    isBuffering,
    autoSwitch,
    needsUserGesture,
    usingSynthFallback,
    toggleMusic,
    resumePlayback,
    toggleAutoSwitch,
    cycleAlternative,
  } = useMusic();

  const { enabled: audioEnabled, toggle: toggleAudio, playTap } = useSound();

  const setOpen = (next: boolean) => {
    setModalOpen(next);
    onModalOpenChange?.(next);
  };

  const isDark = variant === "dark";
  const chapterLabel =
    activeAssignment?.chapterLabel ?? CHAPTER_LABELS[activeChapter];
  const matchReason = activeAssignment?.matchReason ?? currentTrack.moodTag;

  return (
    <>
      <div
        data-interactive="true"
        data-export-ignore="true"
        className={cn(
          "relative z-20 flex w-full items-center justify-between gap-2 border-2 px-2.5 py-1.5 transition-colors",
          isDark
            ? "border-[#FAF6F0]/35 bg-[#1E1A22] text-[#FAF6F0] shadow-[3px_3px_0px_#000000]"
            : "border-[#16141A] bg-[#FAF6F0] text-[#16141A] shadow-[3px_3px_0px_#16141A]",
          className,
        )}
      >
        {/* Left: Cassette / Disc + Track & Match Reason */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playTap();
              if (needsUserGesture) {
                resumePlayback();
              } else {
                toggleMusic();
              }
            }}
            aria-label={
              needsUserGesture
                ? "Tap to drop needle and play music"
                : musicPlaying
                  ? "Pause music"
                  : "Play music"
            }
            className={cn(
              "relative flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#16141A] transition-transform active:translate-y-0.5",
              needsUserGesture
                ? "animate-pulse bg-[#FFE156] text-[#16141A]"
                : musicPlaying
                  ? "bg-[#FF7EB6] text-[#16141A]"
                  : "bg-[#C8F560] text-[#16141A]",
            )}
          >
            {musicPlaying && !needsUserGesture ? (
              isBuffering ? (
                <Disc className="h-4 w-4 animate-spin" weight="fill" aria-hidden />
              ) : (
                <Pause className="h-4 w-4" weight="fill" aria-hidden />
              )
            ) : (
              <Play className="h-4 w-4" weight="fill" aria-hidden />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {/* 4-bar Y2K equalizer */}
              <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
                {[0.55, 1, 0.7, 0.9].map((h, i) => (
                  <span
                    key={i}
                    style={{
                      height: musicPlaying && !needsUserGesture ? `${Math.round(h * 12)}px` : "3px",
                      backgroundColor: currentTrack.accentColor || "#FF7EB6",
                    }}
                    className={cn(
                      "w-[2.5px] transition-all duration-300",
                      musicPlaying && !needsUserGesture && "animate-pulse",
                    )}
                  />
                ))}
              </span>

              <span className="truncate font-display text-xs font-extrabold tracking-tight sm:text-[13px]">
                {needsUserGesture
                  ? `Tap ▶ to play ${currentTrack.title}`
                  : usingSynthFallback
                    ? `${currentTrack.title} · Lo-Fi Synth Fallback`
                    : `${currentTrack.title} — ${currentTrack.artist}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 truncate font-mono-nums text-[10px]">
              <span
                className={cn(
                  "shrink-0 px-1 font-bold uppercase",
                  isDark ? "bg-[#FAF6F0]/15 text-[#C8F560]" : "bg-[#C8F560] text-[#16141A]",
                )}
              >
                {chapterLabel.split("//")[0].trim()}
              </span>
              <span
                className={cn(
                  "truncate",
                  isDark ? "text-[#FAF6F0]/75" : "text-[#4C4652]",
                )}
              >
                {needsUserGesture
                  ? "Autoplay blocked — tap ▶ or Swap"
                  : isBuffering
                    ? "Loading audio…"
                    : currentTrack.source.kind === "local"
                      ? `Our MP3 · ${matchReason}`
                      : matchReason}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex shrink-0 items-center gap-1">
          {activeAssignment && activeAssignment.alternatives.length > 1 && (
            <button
              type="button"
              onClick={() => {
                playTap();
                cycleAlternative();
              }}
              title="Swap to another matching song for this slide"
              aria-label="Swap song for this slide"
              className={cn(
                "inline-flex h-7 items-center gap-1 border px-1.5 font-mono-nums text-[10px] font-bold uppercase transition-colors",
                isDark
                  ? "border-[#FAF6F0]/30 bg-[#FAF6F0]/10 text-[#FAF6F0] hover:bg-[#FAF6F0]/20"
                  : "border-[#16141A] bg-[#EFE9DF] text-[#16141A] hover:bg-[#FFE156]",
              )}
            >
              <ArrowsClockwise className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden md:inline">Swap</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playTap();
              toggleAutoSwitch();
            }}
            title={
              autoSwitch
                ? "Auto-switching per slide (click to lock this song)"
                : "Song locked across slides (click to re-enable auto-switch)"
            }
            aria-label={autoSwitch ? "Lock current song" : "Unlock per-slide switching"}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center border transition-colors",
              !autoSwitch
                ? "border-[#16141A] bg-[#FFE156] text-[#16141A]"
                : isDark
                  ? "border-[#FAF6F0]/30 bg-[#FAF6F0]/10 text-[#FAF6F0] hover:bg-[#FAF6F0]/20"
                  : "border-[#16141A] bg-[#FAF6F0] text-[#16141A] hover:bg-[#EFE9DF]",
            )}
          >
            {autoSwitch ? (
              <LockOpen className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Lock className="h-3.5 w-3.5" weight="fill" aria-hidden />
            )}
          </button>

          <button
            type="button"
            onClick={toggleAudio}
            aria-label={audioEnabled ? "Mute all audio" : "Unmute audio"}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center border transition-colors",
              isDark
                ? "border-[#FAF6F0]/30 bg-[#FAF6F0]/10 text-[#FAF6F0] hover:bg-[#FAF6F0]/20"
                : "border-[#16141A] bg-[#FAF6F0] text-[#16141A] hover:bg-[#EFE9DF]",
            )}
          >
            {audioEnabled ? (
              <SpeakerHigh className="h-3.5 w-3.5 text-[#C8F560]" aria-hidden />
            ) : (
              <SpeakerX className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playTap();
              setOpen(true);
            }}
            className={cn(
              "inline-flex h-7 items-center gap-1 border-2 border-[#16141A] px-2 font-mono-nums text-[10px] font-bold uppercase transition-colors",
              "bg-[#FFE156] text-[#16141A] hover:bg-[#ffe980]",
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" weight="bold" aria-hidden />
            <span>Mixtape</span>
          </button>
        </div>
      </div>

      <TrackSwitcherModal open={modalOpen} onOpenChange={setOpen} />
    </>
  );
}
