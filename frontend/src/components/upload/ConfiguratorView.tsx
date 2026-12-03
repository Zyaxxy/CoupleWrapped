import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Check, FileAudio, LinkSimple, MusicNotesSimple, Plus, Users, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DesktopWindow } from "@/components/y2k/DomainArtifacts";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { resolveYoutubeUrl } from "@/lib/api";
import { useMusic } from "@/lib/music";
import { useSound } from "@/lib/sound";
import type { MusicTrack } from "@/types/music";
import type { AnalyzeRequest, InspectResponse } from "@/types/wrapped";

interface ConfiguratorViewProps {
  inspect: InspectResponse;
  isAnalyzing: boolean;
  error: string | null;
  onBack: () => void;
  onAnalyze: (req: AnalyzeRequest) => void;
}

const DEFAULT_WORDS = ["sorry", "love you", "miss you", "hungry", "omw", "goodnight"];

export function ConfiguratorView({
  inspect,
  isAnalyzing,
  error,
  onBack,
  onAnalyze,
}: ConfiguratorViewProps) {
  const prefersReduced = useReducedMotion();
  const { playTap, playCelebrate } = useSound();
  const { startMusic, preselectedOurSong, setPreselectedOurSong } = useMusic();
  const [ourSongUrl, setOurSongUrl] = useState("");
  const [ourSongError, setOurSongError] = useState<string | null>(null);
  const [resolvingSong, setResolvingSong] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedThreadIds, setSelectedThreadIds] = useState<string[]>(() =>
    inspect.threads.length > 0 ? [inspect.threads[0].id] : [],
  );

  const primaryThread =
    inspect.threads.find((t) => selectedThreadIds.includes(t.id)) ?? inspect.threads[0];
  const allParticipants = Array.from(
    new Set(
      inspect.threads
        .filter((t) => selectedThreadIds.includes(t.id))
        .flatMap((t) => t.participants),
    ),
  );

  const [partnerAAliases, setPartnerAAliases] = useState<string[]>(() =>
    primaryThread?.participants[0] ? [primaryThread.participants[0]] : [],
  );
  const [partnerBAliases, setPartnerBAliases] = useState<string[]>(() =>
    primaryThread?.participants[1] ? [primaryThread.participants[1]] : [],
  );

  const [labelA, setLabelA] = useState<string>(primaryThread?.participants[0] || "You");
  const [labelB, setLabelB] = useState<string>(primaryThread?.participants[1] || "Partner");
  const [yearFilter, setYearFilter] = useState<number | null>(() =>
    inspect.available_years.length > 0
      ? inspect.available_years[inspect.available_years.length - 1]
      : null,
  );
  const [trackedWords, setTrackedWords] = useState<string[]>(DEFAULT_WORDS);
  const [newWord, setNewWord] = useState("");

  const toggleThread = (id: string) => {
    playTap();
    setSelectedThreadIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id],
    );
  };

  const assignParticipant = (name: string, role: "A" | "B") => {
    playTap();
    if (role === "A") {
      setPartnerBAliases((prev) => prev.filter((p) => p !== name));
      setPartnerAAliases((prev) =>
        prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name],
      );
    } else {
      setPartnerAAliases((prev) => prev.filter((p) => p !== name));
      setPartnerBAliases((prev) =>
        prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name],
      );
    }
  };

  const addCustomWord = () => {
    const clean = newWord.trim();
    if (!clean) return;
    if (!trackedWords.some((w) => w.toLowerCase() === clean.toLowerCase())) {
      playTap();
      setTrackedWords((prev) => [...prev, clean]);
    }
    setNewWord("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playCelebrate();
    startMusic();
    onAnalyze({
      upload_id: inspect.upload_id,
      thread_ids: selectedThreadIds,
      partner_a_aliases: partnerAAliases,
      partner_b_aliases: partnerBAliases,
      partner_a_label: labelA.trim() || "Partner A",
      partner_b_label: labelB.trim() || "Partner B",
      year_filter: yearFilter,
      tracked_words: trackedWords,
    });
  };

  const canSubmit =
    !isAnalyzing &&
    selectedThreadIds.length > 0 &&
    partnerAAliases.length > 0 &&
    partnerBAliases.length > 0;

  return (
    <div className="y2k-grain relative flex min-h-[100dvh] w-full flex-col justify-center overflow-x-hidden bg-[#FAF6F0] py-6 text-[#16141A]">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute bottom-0 left-0 h-56 w-56 opacity-50"
      />

      <div className="page-shell relative z-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              playTap();
              onBack();
            }}
            className="y2k-btn h-9 gap-2 rounded-none bg-[#FAF6F0] px-4 font-mono-nums text-xs font-bold uppercase hover:bg-[#FFE156]"
          >
            <ArrowLeft className="h-3.5 w-3.5" weight="bold" aria-hidden />
            Back
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            {inspect.detected_platforms.map((p) => (
              <span
                key={p}
                className="border-2 border-[#16141A] bg-[#8EA8FF] px-3 py-1 font-mono-nums text-xs font-bold uppercase shadow-[2px_2px_0px_#16141A]"
              >
                {p}
              </span>
            ))}
          </div>
        </div>

        <motion.form
          onSubmit={handleSubmit}
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
        >
          <DesktopWindow
            title="SCRAPBOOK_SETUP.EXE // CUSTOMIZE YOUR WRAPPED"
            headerBg="#C8F560"
            bodyBg="#FAF6F0"
            bodyClassName="space-y-6 p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-dashed border-[#16141A]/30 pb-4">
              <h1 className="font-display text-phi-display font-extrabold tracking-tight text-[#16141A]">
                Set Up Your Scrapbook
              </h1>
              <p className="font-mono-nums text-xs font-medium text-[#4C4652]">
                Match your names, pick a year &amp; tag inside jokes.
              </p>
            </div>

            <div className="grid-golden-rev gap-6">
              {/* Minor Column: Chats & Timeframe */}
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="block font-mono-nums text-xs font-bold uppercase tracking-wider text-[#16141A]">
                    Chats Found ({inspect.threads.length})
                  </label>
                  <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto pr-1">
                    {inspect.threads.map((t) => {
                      const active = selectedThreadIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleThread(t.id)}
                          className={`flex min-h-12 items-center justify-between border-2 border-[#16141A] px-3.5 py-2 text-left transition-colors ${
                            active
                              ? "bg-[#FF7EB6] shadow-[2px_2px_0px_#16141A]"
                              : "bg-[#EFE9DF] hover:bg-[#FFE156]/50"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-display text-sm font-bold text-[#16141A]">
                              {t.title}
                            </p>
                            <p className="font-mono-nums text-[11px] text-[#16141A]/75">
                              {t.platform} · {t.message_count.toLocaleString()} msgs
                            </p>
                          </div>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#16141A]" weight="bold" aria-hidden />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block font-mono-nums text-xs font-bold uppercase tracking-wider text-[#16141A]">
                    Timeframe
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setYearFilter(null);
                      }}
                      className={`y2k-btn min-h-9 px-3.5 font-mono-nums text-xs font-bold uppercase ${
                        yearFilter === null ? "bg-[#C8F560]" : "bg-[#FAF6F0]"
                      }`}
                    >
                      All Time
                    </button>
                    {inspect.available_years.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          playTap();
                          setYearFilter(yr);
                        }}
                        className={`y2k-btn min-h-9 px-3.5 font-mono-nums text-xs font-bold ${
                          yearFilter === yr ? "bg-[#C8F560]" : "bg-[#FAF6F0]"
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Major Column: Partner Names & Words */}
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#16141A]" weight="bold" aria-hidden />
                    <span className="font-mono-nums text-xs font-bold uppercase tracking-wider text-[#16141A]">
                      Who&apos;s Who
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-2 border-2 border-[#16141A] bg-[#FF7EB6]/25 p-3.5">
                      <label
                        htmlFor="partner-a-label"
                        className="font-mono-nums text-xs font-bold uppercase text-[#16141A]"
                      >
                        Partner 1 Label
                      </label>
                      <Input
                        id="partner-a-label"
                        value={labelA}
                        onChange={(e) => setLabelA(e.target.value)}
                        className="h-9 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-display text-sm font-bold"
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {allParticipants.map((p) => {
                          const selected = partnerAAliases.includes(p);
                          return (
                            <button
                              key={`a-${p}`}
                              type="button"
                              onClick={() => assignParticipant(p, "A")}
                              className={`border border-[#16141A] px-2.5 py-0.5 font-mono-nums text-xs font-bold transition-colors ${
                                selected
                                  ? "bg-[#FF7EB6] text-[#16141A] shadow-[2px_2px_0px_#16141A]"
                                  : "bg-[#FAF6F0] text-[#4C4652] hover:bg-[#FFE156]"
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2 border-2 border-[#16141A] bg-[#C8F560]/30 p-3.5">
                      <label
                        htmlFor="partner-b-label"
                        className="font-mono-nums text-xs font-bold uppercase text-[#16141A]"
                      >
                        Partner 2 Label
                      </label>
                      <Input
                        id="partner-b-label"
                        value={labelB}
                        onChange={(e) => setLabelB(e.target.value)}
                        className="h-9 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-display text-sm font-bold"
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {allParticipants.map((p) => {
                          const selected = partnerBAliases.includes(p);
                          return (
                            <button
                              key={`b-${p}`}
                              type="button"
                              onClick={() => assignParticipant(p, "B")}
                              className={`border border-[#16141A] px-2.5 py-0.5 font-mono-nums text-xs font-bold transition-colors ${
                                selected
                                  ? "bg-[#C8F560] text-[#16141A] shadow-[2px_2px_0px_#16141A]"
                                  : "bg-[#FAF6F0] text-[#4C4652] hover:bg-[#FFE156]"
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono-nums text-xs font-bold uppercase tracking-wider text-[#16141A]">
                      Words &amp; Inside Jokes
                    </span>
                    <span className="font-mono-nums text-[11px] text-[#4C4652]">
                      Matches cute spellings like &ldquo;luv you&rdquo; &amp; &ldquo;sry&rdquo;
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {trackedWords.map((word) => (
                      <span
                        key={word}
                        className="inline-flex min-h-8 items-center gap-1.5 border-2 border-[#16141A] bg-[#FFE156] px-2.5 font-mono-nums text-xs font-bold text-[#16141A]"
                      >
                        {word}
                        <button
                          type="button"
                          aria-label={`Remove ${word}`}
                          onClick={() => {
                            playTap();
                            setTrackedWords((prev) => prev.filter((w) => w !== word));
                          }}
                          className="p-0.5 hover:text-[#E5484D]"
                        >
                          <X className="h-3 w-3" weight="bold" aria-hidden />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Input
                      value={newWord}
                      onChange={(e) => setNewWord(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomWord();
                        }
                      }}
                      placeholder="Add inside joke (e.g. iced coffee, tacos)..."
                      className="h-9 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-mono-nums text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addCustomWord}
                      className="y2k-btn h-9 gap-1 rounded-none bg-[#8EA8FF] px-3 font-mono-nums text-xs font-bold uppercase"
                    >
                      <Plus className="h-3.5 w-3.5" weight="bold" aria-hidden />
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </div>

              {error && (
              <p className="border-2 border-[#16141A] bg-[#FFE156] px-4 py-2 font-mono-nums text-xs font-bold text-[#E5484D]">
                {error}
              </p>
            )}

            {/* Optional Soundtrack Override ("Our Song" or Auto-Match) */}
            <div className="space-y-2 border-2 border-[#16141A] bg-[#EFE9DF] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <MusicNotesSimple className="h-4 w-4 text-[#FF7EB6]" weight="fill" aria-hidden />
                  <span className="font-mono-nums text-xs font-bold uppercase tracking-wider text-[#16141A]">
                    Soundtrack: {preselectedOurSong ? `${preselectedOurSong.title} (Intro)` : "Auto-Match from Chat & Slides"}
                  </span>
                </div>
                {preselectedOurSong && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setPreselectedOurSong(null);
                    }}
                    className="border border-[#16141A] bg-[#FAF6F0] px-2 py-0.5 font-mono-nums text-[10px] font-bold uppercase hover:bg-[#FFE156]"
                  >
                    Use Auto-Match
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Input
                    value={ourSongUrl}
                    onChange={(e) => {
                      setOurSongUrl(e.target.value);
                      setOurSongError(null);
                    }}
                    placeholder="Optional: Paste a YouTube link for Slide 01 ('Our Song')..."
                    className="h-8 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-mono-nums text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={resolvingSong || !ourSongUrl.trim()}
                  onClick={async () => {
                    if (!ourSongUrl.trim()) return;
                    playTap();
                    setResolvingSong(true);
                    setOurSongError(null);
                    try {
                      const resolved = await resolveYoutubeUrl(ourSongUrl);
                      const track: MusicTrack = {
                        id: `our-song-${resolved.video_id}`,
                        title: resolved.title,
                        artist: resolved.author_name,
                        moodTag: "Our Song",
                        accentColor: "#FF7EB6",
                        thumbnailUrl: resolved.thumbnail_url,
                        source: {
                          kind: "youtube",
                          videoId: resolved.video_id,
                          startSeconds: 0,
                        },
                      };
                      setPreselectedOurSong(track);
                      setOurSongUrl("");
                    } catch (err) {
                      setOurSongError(err instanceof Error ? err.message : "Invalid YouTube link.");
                    } finally {
                      setResolvingSong(false);
                    }
                  }}
                  className="y2k-btn h-8 gap-1 rounded-none bg-[#FFE156] px-2.5 font-mono-nums text-[11px] font-bold uppercase"
                >
                  <LinkSimple className="h-3.5 w-3.5" aria-hidden />
                  {resolvingSong ? "Checking…" : "Attach Link"}
                </Button>

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    const track: MusicTrack = {
                      id: `our-mp3-${Date.now()}`,
                      title: file.name.replace(/\.[^/.]+$/, ""),
                      artist: "Our Song (Local MP3)",
                      moodTag: "Our Song",
                      accentColor: "#C8F560",
                      source: {
                        kind: "local",
                        objectUrl: URL.createObjectURL(file),
                        fileName: file.name,
                      },
                    };
                    setPreselectedOurSong(track);
                    setOurSongError(null);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => audioInputRef.current?.click()}
                  className="y2k-btn h-8 gap-1 rounded-none bg-[#C8F560] px-2.5 font-mono-nums text-[11px] font-bold uppercase"
                >
                  <FileAudio className="h-3.5 w-3.5" aria-hidden />
                  Drop MP3
                </Button>
              </div>

              {ourSongError && (
                <p className="font-mono-nums text-[11px] font-bold text-[#E5484D]">
                  {ourSongError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end border-t-2 border-dashed border-[#16141A]/30 pt-4">
              <Button
                type="submit"
                size="lg"
                disabled={!canSubmit}
                className="y2k-btn h-12 w-full gap-2 rounded-none bg-[#FF7EB6] font-display text-sm font-extrabold uppercase tracking-wide text-[#16141A] hover:bg-[#ff94c3] sm:w-auto sm:px-8"
              >
                <PixelSticker kind="spark" color="#FFE156" size={20} animateFloat={false} />
                {isAnalyzing ? "Printing Your Wrapped…" : "Unwrap Our Story"}
              </Button>
            </div>
          </DesktopWindow>
        </motion.form>
      </div>
    </div>
  );
}
