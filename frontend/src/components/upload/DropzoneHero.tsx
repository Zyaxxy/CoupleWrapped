import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  AppleLogo,
  FolderOpen,
  InstagramLogo,
  MusicNote,
  MusicNotesSimple,
  SpeakerHigh,
  SpeakerX,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import DynamicDropZone from "@/components/pinui/DynamicDropZone";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { DesktopWindow } from "@/components/y2k/DomainArtifacts";
import { Button } from "@/components/ui/button";
import { PlatformGuideModal } from "@/components/upload/PlatformGuideModal";
import { useMusic } from "@/lib/music";
import { useSound } from "@/lib/sound";

interface DropzoneHeroProps {
  isLoading: boolean;
  error: string | null;
  onFilesSelected: (files: File[]) => void;
  onLaunchDemo: () => void;
  onClearError: () => void;
}

export function DropzoneHero({
  isLoading,
  error,
  onFilesSelected,
  onLaunchDemo,
  onClearError,
}: DropzoneHeroProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<"whatsapp" | "instagram" | "imessage">("whatsapp");
  const prefersReduced = useReducedMotion();
  const {
    enabled: soundEnabled,
    toggle: toggleSound,
    playTap,
    playPop,
  } = useSound();
  const { musicPlaying, toggleMusic, startMusic } = useMusic();

  const openGuide = (tab: "whatsapp" | "instagram" | "imessage") => {
    playTap();
    setGuideTab(tab);
    setGuideOpen(true);
  };

  const handleBrowse = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > 0) {
      playPop();
      onFilesSelected(picked);
    }
    e.target.value = "";
  };

  return (
    <div className="y2k-grain relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#FAF6F0] text-[#16141A]">
      {/* Halftone corner accent */}
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute right-0 top-0 h-64 w-64 opacity-50"
      />

      <header className="page-shell relative z-10 flex items-center justify-between gap-2 py-2 sm:gap-3 sm:py-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="y2k-box-sm inline-flex h-8 w-8 shrink-0 items-center justify-center bg-[#FF7EB6] sm:h-10 sm:w-10">
            <PixelSticker kind="heart" color="#FAF6F0" size={18} animateFloat={false} />
          </span>
          <div className="min-w-0">
            <span className="block truncate font-display text-base font-extrabold uppercase tracking-tight text-[#16141A] sm:text-2xl">
              Couple Wrapped
            </span>
            <span className="ml-2 hidden border-2 border-[#16141A] bg-[#FFE156] px-2 py-0.5 font-mono-nums text-[10px] font-bold uppercase tracking-widest sm:inline-block">
              Y2K SCRAPBOOK
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleMusic}
            aria-label={musicPlaying ? "Pause music" : "Play music"}
            className="y2k-btn h-8 gap-1.5 rounded-none bg-[#FAF6F0] px-2 text-[11px] font-bold text-[#16141A] hover:bg-[#FFE156] sm:h-9 sm:px-3 sm:text-xs"
          >
            {musicPlaying ? (
              <MusicNotesSimple className="h-4 w-4" weight="fill" aria-hidden />
            ) : (
              <MusicNote className="h-4 w-4" aria-hidden />
            )}
            <span className="hidden sm:inline">{musicPlaying ? "MUSIC ON" : "PLAY MUSIC"}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            className="y2k-btn h-8 rounded-none bg-[#FAF6F0] px-2 text-xs text-[#16141A] hover:bg-[#C8F560] sm:h-9 sm:px-2.5"
          >
            {soundEnabled ? (
              <SpeakerHigh className="h-4 w-4" aria-hidden />
            ) : (
              <SpeakerX className="h-4 w-4" aria-hidden />
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openGuide("whatsapp")}
            className="y2k-btn h-8 rounded-none bg-[#8EA8FF] px-2 font-mono-nums text-[11px] font-bold uppercase text-[#16141A] hover:bg-[#a6bcff] sm:h-9 sm:px-3.5 sm:text-xs"
          >
            <span className="sm:hidden">Export</span>
            <span className="hidden sm:inline">How to Export</span>
          </Button>
        </div>
      </header>

      <main className="page-shell grid-golden relative z-10 flex flex-1 flex-col gap-8 pb-8 pt-2 lg:gap-12">
        {/* Major Column */}
        <div className="relative flex flex-col items-start space-y-5">
          {/* Privacy-First Trust Badge */}
          <div className="y2k-box-sm inline-flex items-center gap-2.5 bg-[#C8F560] px-3.5 py-1.5 font-mono-nums text-xs font-bold text-[#16141A]">
            <PixelSticker kind="padlock" color="#FFE156" size={20} animateFloat={false} />
            <span>100% LOCAL &amp; PRIVATE — YOUR CHATS NEVER LEAVE YOUR DEVICE</span>
          </div>

          <div className="relative">
            <p className="mb-2 font-mono-nums text-[11px] font-bold uppercase tracking-widest text-[#4C4652] sm:text-xs">
              Spotify Wrapped, for a couple
            </p>
            <h1 className="font-display text-[clamp(2.15rem,8vw,4.25rem)] font-extrabold leading-[0.95] tracking-tight text-[#16141A]">
              The year-in-review
              <span className="mt-1 block">
                for{" "}
                <span className="inline-block border-2 border-[#16141A] bg-[#FF7EB6] px-2 py-0.5 shadow-[3px_3px_0px_#16141A]">
                  your texts.
                </span>
              </span>
            </h1>
            <div className="pointer-events-none absolute -right-5 -top-5 hidden sm:block">
              <PixelSticker kind="cassette" color="#8EA8FF" accent="#FFE156" size={50} />
            </div>
          </div>

          <p className="max-w-xl text-pretty font-mono-nums text-sm leading-relaxed text-[#4C4652] sm:text-base">
            Upload a <strong className="text-[#16141A]">WhatsApp</strong>,{" "}
            <strong className="text-[#16141A]">Instagram</strong>, or{" "}
            <strong className="text-[#16141A]">iMessage</strong> export. Couple Wrapped counts who
            texted more, your longest streak, and the words you both keep saying, then plays it as
            saveable 9:16 story cards.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".zip,.txt,.json,.csv,.db,.sqlite"
            onChange={handleBrowse}
            className="hidden"
            aria-label="Upload chat export files"
          />

          {error && (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="y2k-box-sm flex w-full items-start gap-3 bg-[#FFE156] p-3 font-mono-nums text-xs text-[#16141A]"
              role="alert"
            >
              <WarningCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5484D]" weight="bold" aria-hidden />
              <div className="flex-1">
                <p className="font-bold uppercase">Couldn&apos;t read that chat export</p>
                <p className="mt-0.5 opacity-85">{error}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onClearError}
                className="y2k-btn h-7 rounded-none bg-[#FAF6F0] px-2 text-xs font-bold"
              >
                Dismiss
              </Button>
            </motion.div>
          )}
        </div>

        {/* Minor Column: Polaroids + Actions + Works With on top of Y2K Desktop Dropper Window */}
        <div className="flex flex-col items-center justify-center">
          
            <div className="relative w-full">
              <div className="pointer-events-none absolute -right-4 -top-5 z-20">
                <PixelSticker kind="trophy" color="#FFE156" accent="#C8F560" size={42} />
              </div>

              <DesktopWindow
                title="CHAT_DROPPER_2003.EXE"
                headerBg="#FF7EB6"
                bodyBg="#FAF6F0"
                bodyClassName="flex flex-col items-center p-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    fileInputRef.current?.click();
                  }}
                  className="mb-2.5 flex w-full cursor-pointer items-center justify-between text-left"
                >
                  <span className="font-mono-nums text-xs font-bold uppercase tracking-wider text-[#16141A]">
                    &gt; Drop or tap to upload chat
                  </span>
                  <span className="border border-[#16141A] bg-[#FFE156] px-2 py-0.5 font-mono-nums text-[10px] font-bold">
                    .ZIP / .TXT / .JSON / .DB
                  </span>
                </button>

                {isLoading ? (
                  <div className="flex h-[240px] w-full flex-col items-center justify-center gap-3 border-2 border-dashed border-[#16141A] bg-[#FFE156]/40 p-6 text-center">
                    <div className="h-10 w-10 animate-spin border-4 border-[#16141A] border-t-[#FF7EB6]" />
                    <div className="space-y-1">
                      <p className="font-display text-xl font-extrabold text-[#16141A]">
                        UNPACKING RECEIPTS…
                      </p>
                      <p className="font-mono-nums text-xs text-[#4C4652]">
                        Scanning names, streaks &amp; 2 AM spirals
                      </p>
                    </div>
                  </div>
                ) : (
                  <DynamicDropZone
                    theme="light"
                    corner={8}
                    uploadMs={900}
                    demoFile={false}
                    onActivate={() => {
                      playPop();
                      fileInputRef.current?.click();
                    }}
                    onDrop={(files) => {
                      if (files.length > 0) {
                        playPop();
                        onFilesSelected(files);
                      }
                    }}
                  />
                )}

                <p className="mt-2.5 text-center font-mono-nums text-[11px] font-medium text-[#4C4652]">
                  Parsed locally · Zero cloud uploads · Instant 9:16 story cards
                </p>
              </DesktopWindow>
              <div className="relative flex w-full max-w-md flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                size="default"
                disabled={isLoading}
                onClick={() => {
                  playPop();
                  fileInputRef.current?.click();
                }}
                className="y2k-btn h-11 flex-1 gap-2 rounded-none bg-[#C8F560] px-4 font-display text-xs font-extrabold uppercase tracking-wide text-[#16141A] hover:bg-[#d5f880] sm:text-sm"
              >
                <FolderOpen className="h-4 w-4 shrink-0" weight="bold" aria-hidden />
                Choose Chat File
              </Button>

              <Button
                type="button"
                size="default"
                variant="outline"
                disabled={isLoading}
                onClick={() => {
                  playPop();
                  startMusic();
                  onLaunchDemo();
                }}
                className="y2k-btn h-11 flex-1 gap-2 rounded-none bg-[#FFE156] px-4 font-display text-xs font-extrabold uppercase tracking-wide text-[#16141A] hover:bg-[#ffe980] sm:text-sm"
              >
                <PixelSticker kind="spark" color="#FF7EB6" size={18} animateFloat={false} />
                Try Demo Wrapped
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-nums text-xs font-bold uppercase tracking-wider text-[#4C4652]">
                Works with:
              </span>
              <button
                type="button"
                onClick={() => openGuide("whatsapp")}
                className="y2k-btn inline-flex min-h-8 items-center gap-1.5 bg-[#C8F560] px-3 py-1 font-mono-nums text-xs font-bold text-[#16141A]"
              >
                <WhatsappLogo className="h-3.5 w-3.5" weight="bold" aria-hidden />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => openGuide("instagram")}
                className="y2k-btn inline-flex min-h-8 items-center gap-1.5 bg-[#FF7EB6] px-3 py-1 font-mono-nums text-xs font-bold text-[#16141A]"
              >
                <InstagramLogo className="h-3.5 w-3.5" weight="bold" aria-hidden />
                Instagram
              </button>
              <button
                type="button"
                onClick={() => openGuide("imessage")}
                className="y2k-btn inline-flex min-h-8 items-center gap-1.5 bg-[#8EA8FF] px-3 py-1 font-mono-nums text-xs font-bold text-[#16141A]"
              >
                <AppleLogo className="h-3.5 w-3.5" weight="bold" aria-hidden />
                iMessage
              </button>
            </div>

            </div>
          </div>
        </div>
      </main>

      <PlatformGuideModal open={guideOpen} onOpenChange={setGuideOpen} initialTab={guideTab} />
    </div>
  );
}
