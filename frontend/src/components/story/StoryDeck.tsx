import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  ArrowRight,
  DownloadSimple,
  MusicNote,
  MusicNotesSimple,
  Pause,
  Play,
  SpeakerHigh,
  SpeakerX,
  SquaresFour,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { StoryProgressBar } from "@/components/story/StoryProgressBar";
import { Slide01Cover } from "@/components/story/slides/Slide01Cover";
import { Slide02BigPicture } from "@/components/story/slides/Slide02BigPicture";
import { Slide03Obsession } from "@/components/story/slides/Slide03Obsession";
import { Slide04WordTracker } from "@/components/story/slides/Slide04WordTracker";
import { Slide05LaughMeter } from "@/components/story/slides/Slide05LaughMeter";
import { Slide06NightOwl } from "@/components/story/slides/Slide06NightOwl";
import { Slide07FunnyChaos } from "@/components/story/slides/Slide07FunnyChaos";
import { Slide08Archetype } from "@/components/story/slides/Slide08Archetype";
import { MiniNowPlayingBar } from "@/components/music/MiniNowPlayingBar";
import { useMusic } from "@/lib/music";
import { useSound } from "@/lib/sound";
import type { WrappedReport } from "@/types/wrapped";

interface StoryDeckProps {
  report: WrappedReport;
  onOpenBento: () => void;
  onReset: () => void;
}

const TOTAL_SLIDES = 8;
const SLIDE_DURATION_MS = 20000;
const TAP_MAX_DIST_PX = 3;
const TAP_MAX_MS = 150;
const SWIPE_MIN_DIST_PX = 36;

export function StoryDeck({ report, onOpenBento, onReset }: StoryDeckProps) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savingPng, setSavingPng] = useState(false);
  const [musicModalOpen, setMusicModalOpen] = useState(false);

  const exportRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const pointerDownRef = useRef<{
    x: number;
    y: number;
    time: number;
    moved: boolean;
    held: boolean;
    pointerId: number;
  } | null>(null);

  const prefersReduced = useReducedMotion();
  const {
    enabled: soundEnabled,
    toggle: toggleSound,
    playSlide,
    playTap,
    playCelebrate,
  } = useSound();
  const {
    musicPlaying,
    toggleMusic,
    setActiveSlideIndex,
  } = useMusic();

  const goNext = useCallback(() => {
    setDirection(1);
    setIndex((prev) => {
      if (prev >= TOTAL_SLIDES - 1) {
        playCelebrate();
        onOpenBento();
        return prev;
      }
      playSlide();
      return prev + 1;
    });
    setProgress(0);
  }, [onOpenBento, playCelebrate, playSlide]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setIndex((prev) => {
      if (prev <= 0) return 0;
      playSlide();
      return prev - 1;
    });
    setProgress(0);
  }, [playSlide]);

  const jumpTo = useCallback(
    (target: number) => {
      setDirection(target >= index ? 1 : -1);
      playSlide();
      setIndex(target);
      setProgress(0);
    },
    [index, playSlide],
  );

  useEffect(() => {
    setActiveSlideIndex(index);
  }, [index, setActiveSlideIndex]);

  useEffect(() => {
    if (paused || isHolding || musicModalOpen || index === TOTAL_SLIDES - 1) return;
    const stepMs = 80;
    const increment = (stepMs / SLIDE_DURATION_MS) * 100;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          goNext();
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [paused, isHolding, musicModalOpen, index, goNext]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " ") {
        e.preventDefault();
        playTap();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, playTap]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, [data-interactive='true']")) return;

    clearHoldTimer();
    pointerDownRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      moved: false,
      held: false,
      pointerId: e.pointerId,
    };

    holdTimerRef.current = window.setTimeout(() => {
      if (pointerDownRef.current && !pointerDownRef.current.moved) {
        pointerDownRef.current.held = true;
        setIsHolding(true);
      }
    }, TAP_MAX_MS);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const down = pointerDownRef.current;
    if (!down || down.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (dist > TAP_MAX_DIST_PX) {
      down.moved = true;
      clearHoldTimer();
      setIsHolding(false);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    clearHoldTimer();
    setIsHolding(false);
    const down = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!down || down.pointerId !== e.pointerId) return;

    const elapsed = performance.now() - down.time;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;

    // Horizontal swipe advances/rewinds story
    if (down.moved && Math.abs(dx) >= SWIPE_MIN_DIST_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }

    // Ignore release after hold-to-pause or micro-drag
    if (down.held || down.moved || elapsed >= TAP_MAX_MS) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    if (relX < rect.width * 0.3) goPrev();
    else goNext();
  };

  const handleStagePointerCancel = () => {
    clearHoldTimer();
    setIsHolding(false);
    pointerDownRef.current = null;
  };

  const handleDownloadSlidePng = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!exportRef.current || savingPng) return;
    setSavingPng(true);
    playTap();
    try {
      const dataUrl = await toPng(exportRef.current, {
        pixelRatio: 3,
        cacheBust: true,
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset.exportIgnore === "true") {
            return false;
          }
          return true;
        },
      });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `couple-wrapped-story-${index + 1}.png`;
      a.click();
    } finally {
      setSavingPng(false);
    }
  };

  const renderSlide = () => {
    switch (index) {
      case 0:
        return <Slide01Cover report={report} />;
      case 1:
        return <Slide02BigPicture report={report} />;
      case 2:
        return <Slide03Obsession report={report} />;
      case 3:
        return <Slide04WordTracker report={report} />;
      case 4:
        return <Slide05LaughMeter report={report} />;
      case 5:
        return <Slide06NightOwl report={report} />;
      case 6:
        return <Slide07FunnyChaos report={report} />;
      default:
        return <Slide08Archetype report={report} onFinishToBento={onOpenBento} />;
    }
  };

  return (
    <div className="y2k-grain relative flex min-h-[100dvh] w-full flex-col items-center justify-between overflow-hidden bg-[#18151A] px-3 py-3 text-[#FAF6F0]">
      {/* Subtle dark-mode halftone corner */}
      <div
        aria-hidden="true"
        className="y2k-halftone-light pointer-events-none absolute inset-0 opacity-25"
      />

      {/* Outer Story Deck Top Bar (excluded from PNG export) */}
      <header className="relative z-20 flex w-full max-w-[440px] flex-col gap-1 sm:max-w-[540px] sm:gap-2 md:max-w-[680px] lg:max-w-[780px]">
        <StoryProgressBar
          total={TOTAL_SLIDES}
          current={index}
          progress={index === TOTAL_SLIDES - 1 ? 100 : progress}
          onJump={jumpTo}
        />

        <div className="flex items-center justify-between gap-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onReset}
              className="border border-[#FAF6F0]/35 bg-[#FAF6F0]/10 px-2 py-0.5 font-mono-nums text-[10px] font-bold text-[#FAF6F0] hover:bg-[#FAF6F0]/20 sm:px-2.5 sm:py-1 sm:text-[11px]"
            >
              ← NEW
            </button>
            <span className="truncate font-mono-nums text-[10px] font-bold text-[#C8F560] sm:text-[11px]">
              {String(index + 1).padStart(2, "0")} / {String(TOTAL_SLIDES).padStart(2, "0")}
              {isHolding ? " · PAUSED" : ""}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleMusic}
              aria-label={musicPlaying ? "Pause background music" : "Play background music"}
              className="hidden h-7 items-center gap-1 border border-[#FAF6F0]/35 bg-[#FAF6F0]/10 px-2 font-mono-nums text-[10px] font-bold text-[#FAF6F0] hover:bg-[#FAF6F0]/20 sm:inline-flex sm:h-8 sm:text-[11px]"
            >
              {musicPlaying ? (
                <MusicNotesSimple className="h-3.5 w-3.5 text-[#FF7EB6]" weight="fill" aria-hidden />
              ) : (
                <MusicNote className="h-3.5 w-3.5" aria-hidden />
              )}
              <span className="hidden sm:inline">{musicPlaying ? "ON" : "MUSIC"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTap();
                setPaused((p) => !p);
              }}
              aria-label={paused ? "Resume story" : "Pause story"}
              className="inline-flex h-7 w-7 items-center justify-center border border-[#FAF6F0]/35 bg-[#FAF6F0]/10 text-[#FAF6F0] hover:bg-[#FAF6F0]/20 sm:h-8 sm:w-8"
            >
              {paused ? (
                <Play className="h-3.5 w-3.5" weight="fill" aria-hidden />
              ) : (
                <Pause className="h-3.5 w-3.5" weight="fill" aria-hidden />
              )}
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? "Mute audio" : "Enable audio"}
              className="hidden h-7 w-7 items-center justify-center border border-[#FAF6F0]/35 bg-[#FAF6F0]/10 text-[#FAF6F0] hover:bg-[#FAF6F0]/20 sm:inline-flex sm:h-8 sm:w-8"
            >
              {soundEnabled ? (
                <SpeakerHigh className="h-3.5 w-3.5 text-[#C8F560]" aria-hidden />
              ) : (
                <SpeakerX className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenBento}
              className="h-7 gap-1 rounded-none border border-[#FAF6F0]/35 bg-[#FAF6F0]/10 px-2 font-mono-nums text-[10px] font-bold uppercase text-[#FAF6F0] hover:bg-[#FAF6F0]/20 sm:h-8 sm:px-2.5 sm:text-[11px]"
            >
              <SquaresFour className="h-3.5 w-3.5" aria-hidden />
              Board
            </Button>
          </div>
        </div>

        <MiniNowPlayingBar
          variant="dark"
          onModalOpenChange={setMusicModalOpen}
        />
      </header>

      {/* Center Story Stage + Desktop Side Arrows */}
      <div className="relative z-10 my-2 flex w-full flex-1 items-center justify-center gap-4 md:gap-6">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={goPrev}
          disabled={index === 0}
          aria-label="Previous slide"
          className="y2k-btn hidden h-11 w-11 shrink-0 rounded-none bg-[#FAF6F0] text-[#16141A] hover:bg-[#FFE156] md:inline-flex"
        >
          <ArrowLeft className="h-4 w-4" weight="bold" aria-hidden />
        </Button>

        {/* Responsive Story Graphic Container (mobile portrait -> spacious webview stage) */}
        <div
          ref={exportRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerCancel}
          className="relative h-[min(740px,calc(100dvh-11.25rem))] w-full max-w-[440px] cursor-pointer touch-pan-y select-none overflow-hidden border-2 border-[#16141A] shadow-[8px_8px_0px_#000000] sm:max-w-[540px] md:w-[680px] md:max-w-[680px] lg:w-[780px] lg:max-w-[780px]"
        >
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={index}
              custom={direction}
              initial={
                prefersReduced
                  ? false
                  : { opacity: 0, x: direction * 36 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * -36 }
              }
              transition={{ type: "spring", stiffness: 340, damping: 30 }}
              className="relative h-full w-full"
            >
              {renderSlide()}
            </motion.div>
          </AnimatePresence>

          {/* Subtle clean watermark inside 9:16 exported Story graphic */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between border-t-2 border-[#16141A] bg-[#FAF6F0] px-3.5 py-1.5 font-mono-nums text-[9px] font-bold uppercase tracking-widest text-[#16141A]">
            <span className="truncate">
              {report.partner_a_label} &amp; {report.partner_b_label}
            </span>
            <span className="shrink-0">COUPLE WRAPPED {report.year_label}</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={goNext}
          aria-label="Next slide"
          className="y2k-btn hidden h-11 w-11 shrink-0 rounded-none bg-[#C8F560] text-[#16141A] hover:bg-[#d8fa82] md:inline-flex"
        >
          <ArrowRight className="h-4 w-4" weight="bold" aria-hidden />
        </Button>
      </div>

      {/* Bottom Action Bar (Save Card + Hint) */}
      <footer className="relative z-20 flex w-full max-w-[440px] items-center justify-between gap-3 sm:max-w-[540px] md:max-w-[680px] lg:max-w-[780px]">
        <span className="font-mono-nums text-[10px] font-medium uppercase tracking-wider text-[#FAF6F0]/70">
          Tap sides · Hold to pause · Swipe
        </span>

        <Button
          type="button"
          size="sm"
          onClick={handleDownloadSlidePng}
          disabled={savingPng}
          className="y2k-btn h-9 gap-1.5 rounded-none bg-[#FFE156] px-4 font-mono-nums text-xs font-bold uppercase text-[#16141A] hover:bg-[#ffe980]"
        >
          <DownloadSimple className="h-4 w-4" weight="bold" aria-hidden />
          {savingPng ? "Saving…" : "Save Card"}
        </Button>
      </footer>
    </div>
  );
}
