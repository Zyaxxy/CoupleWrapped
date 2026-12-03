import { useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  Check,
  FileAudio,
  LinkSimple,
  MagnifyingGlass,
  MusicNotesSimple,
  Play,
  SpeakerHigh,
  YoutubeLogo,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resolveYoutubeUrl, searchYoutubeTracks } from "@/lib/api";
import { ALL_CURATED_TRACKS, CHAPTER_LABELS, SLIDE_CHAPTER_ORDER } from "@/lib/musicCatalog";
import { useMusic } from "@/lib/music";
import { useSound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { MusicTrack, SlideChapterId, YoutubeSearchItem } from "@/types/music";

interface TrackSwitcherModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TrackSwitcherModal({ open, onOpenChange }: TrackSwitcherModalProps) {
  const {
    plan,
    activeChapter,
    currentTrack,
    autoSwitch,
    volume,
    setActiveChapter,
    startMusic,
    setVolume,
    toggleAutoSwitch,
    setChapterTrack,
    applyGlobalTrack,
    resetCustomizations,
  } = useMusic();

  const { playPop, playTap } = useSound();

  const [targetChapter, setTargetChapter] = useState<SlideChapterId>(activeChapter);
  const [crateFilter, setCrateFilter] = useState("");

  // YouTube search & URL paste state
  const [ytQuery, setYtQuery] = useState("");
  const [ytResults, setYtResults] = useState<YoutubeSearchItem[]>([]);
  const [ytWarning, setYtWarning] = useState<string | null>(null);
  const [searchingYt, setSearchingYt] = useState(false);

  const [ytLinkInput, setYtLinkInput] = useState("");
  const [resolvingLink, setResolvingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const effectiveTarget = targetChapter ?? activeChapter;

  const filteredCrate = useMemo(() => {
    const q = crateFilter.trim().toLowerCase();
    if (!q) return ALL_CURATED_TRACKS;
    return ALL_CURATED_TRACKS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.moodTag.toLowerCase().includes(q),
    );
  }, [crateFilter]);

  const assignTrack = (track: MusicTrack, scope: "chapter" | "all") => {
    playPop();
    if (scope === "all") {
      applyGlobalTrack(track);
    } else {
      setChapterTrack(effectiveTarget, track);
      if (autoSwitch) {
        setActiveChapter(effectiveTarget);
      }
    }
    startMusic();
  };

  const handleYoutubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = ytQuery.trim();
    if (!clean || searchingYt) return;
    playTap();
    setSearchingYt(true);
    setYtWarning(null);
    try {
      const res = await searchYoutubeTracks(clean);
      setYtResults(res.results);
      setYtWarning(res.warning);
    } catch (err) {
      setYtWarning(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearchingYt(false);
    }
  };

  const handleResolveLink = async (
    e: React.FormEvent,
    scope: "chapter" | "all",
  ) => {
    e.preventDefault();
    if (!ytLinkInput.trim() || resolvingLink) return;
    playTap();
    setResolvingLink(true);
    setLinkError(null);
    try {
      const resolved = await resolveYoutubeUrl(ytLinkInput);
      const customTrack: MusicTrack = {
        id: `yt-custom-${resolved.video_id}-${Date.now()}`,
        title: resolved.title,
        artist: resolved.author_name,
        moodTag: "Custom YouTube",
        accentColor: "#FF7EB6",
        thumbnailUrl: resolved.thumbnail_url,
        source: {
          kind: "youtube",
          videoId: resolved.video_id,
          startSeconds: 0,
        },
      };
      assignTrack(customTrack, scope);
      setYtLinkInput("");
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "Invalid YouTube link.");
    } finally {
      setResolvingLink(false);
    }
  };

  const handleLocalFilePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    scope: "chapter" | "all",
  ) => {
    setLocalError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("audio/") && !/\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name)) {
      setLocalError("Please choose an audio file (.mp3, .m4a, .wav, .ogg).");
      return;
    }
    const cleanName = file.name.replace(/\.[^/.]+$/, "");
    const objectUrl = URL.createObjectURL(file);
    const localTrack: MusicTrack = {
      id: `local-${Date.now()}`,
      title: cleanName,
      artist: "Our Song (Local Audio)",
      moodTag: "Local MP3",
      accentColor: "#C8F560",
      source: {
        kind: "local",
        objectUrl,
        fileName: file.name,
      },
    };
    assignTrack(localTrack, scope);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-interactive="true"
        className="max-h-[88dvh] overflow-y-auto rounded-none border-2 border-[#16141A] bg-[#FAF6F0] p-0 text-[#16141A] shadow-[8px_8px_0px_#16141A] sm:max-w-2xl"
      >
        {/* Window Chrome Header */}
        <div className="flex items-center justify-between border-b-2 border-[#16141A] bg-[#FFE156] px-4 py-2.5 pr-12">
          <div className="flex items-center gap-2">
            <MusicNotesSimple className="h-4 w-4 text-[#16141A]" weight="fill" aria-hidden />
            <span className="font-mono-nums text-xs font-bold uppercase tracking-wider">
              COUPLE MIXTAPE DECK // {plan?.paletteName ?? "CUSTOM SOUNDTRACK"}
            </span>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <DialogHeader className="space-y-1 text-left">
            <DialogTitle className="font-display text-xl font-extrabold tracking-tight">
              Your Chat-Matched Soundtrack
            </DialogTitle>
            <DialogDescription className="font-mono-nums text-xs text-[#4C4652]">
              {plan?.paletteTagline ??
                "Songs shift automatically per slide mood, or drop your own YouTube / MP3 pick."}
            </DialogDescription>
          </DialogHeader>

          {/* Volume + Auto-Switch Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#16141A] bg-[#EFE9DF] p-2.5">
            <label className="flex items-center gap-2 font-mono-nums text-xs font-bold">
              <SpeakerHigh className="h-4 w-4" aria-hidden />
              <span>VOL</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                className="h-2 w-24 accent-[#16141A]"
              />
              <span className="w-8 text-right">{Math.round(volume * 100)}%</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  toggleAutoSwitch();
                }}
                className={cn(
                  "border-2 border-[#16141A] px-2.5 py-1 font-mono-nums text-[11px] font-bold uppercase",
                  autoSwitch ? "bg-[#C8F560]" : "bg-[#FF7EB6]",
                )}
              >
                {autoSwitch ? "Auto-Switch: ON" : "Track Locked: ON"}
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  resetCustomizations();
                }}
                className="inline-flex items-center gap-1 border-2 border-[#16141A] bg-[#FAF6F0] px-2.5 py-1 font-mono-nums text-[11px] font-bold uppercase hover:bg-[#FFE156]"
              >
                <ArrowCounterClockwise className="h-3.5 w-3.5" aria-hidden />
                Reset
              </button>
            </div>
          </div>

          {/* Target Slide Selector */}
          <div className="space-y-1.5">
            <span className="block font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#4C4652]">
              Editing Slide Chapter:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SLIDE_CHAPTER_ORDER.map((ch, idx) => {
                const selected = effectiveTarget === ch;
                const isLive = activeChapter === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      playTap();
                      setTargetChapter(ch);
                    }}
                    className={cn(
                      "border-2 border-[#16141A] px-2 py-1 font-mono-nums text-[10px] font-bold uppercase transition-colors",
                      selected
                        ? "bg-[#16141A] text-[#FAF6F0]"
                        : isLive
                          ? "bg-[#FF7EB6] text-[#16141A]"
                          : "bg-[#FAF6F0] text-[#16141A] hover:bg-[#FFE156]",
                    )}
                  >
                    {idx < 8 ? `0${idx + 1}` : "Board"}
                  </button>
                );
              })}
            </div>
          </div>

          <Tabs defaultValue="mixtape" className="w-full">
            <TabsList className="grid w-full grid-cols-3 rounded-none border-2 border-[#16141A] bg-[#EFE9DF] p-0.5">
              <TabsTrigger
                value="mixtape"
                className="rounded-none font-mono-nums text-xs font-bold uppercase data-[state=active]:bg-[#16141A] data-[state=active]:text-[#FAF6F0]"
              >
                Chat Mixtape
              </TabsTrigger>
              <TabsTrigger
                value="youtube"
                className="rounded-none font-mono-nums text-xs font-bold uppercase data-[state=active]:bg-[#16141A] data-[state=active]:text-[#FAF6F0]"
              >
                YouTube / Link
              </TabsTrigger>
              <TabsTrigger
                value="local"
                className="rounded-none font-mono-nums text-xs font-bold uppercase data-[state=active]:bg-[#16141A] data-[state=active]:text-[#FAF6F0]"
              >
                Our MP3
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Chat Mixtape Queue + Curated Crate */}
            <TabsContent value="mixtape" className="mt-3 space-y-4">
              {plan && (
                <div className="space-y-1.5">
                  <span className="font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#4C4652]">
                    Slide-by-Slide Auto Queue
                  </span>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {SLIDE_CHAPTER_ORDER.map((ch) => {
                      const item = plan.assignments[ch];
                      const isPlaying = currentTrack.id === item.track.id && activeChapter === ch;
                      return (
                        <div
                          key={ch}
                          className={cn(
                            "flex items-center justify-between gap-2 border-2 border-[#16141A] p-2",
                            isPlaying ? "bg-[#C8F560]" : "bg-[#FAF6F0]",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 font-mono-nums text-[10px] font-bold uppercase">
                              <span className="bg-[#16141A] px-1 text-[#FAF6F0]">
                                {item.chapterLabel.split("//")[0].trim()}
                              </span>
                              <span className="truncate text-[#4C4652]">{item.matchReason}</span>
                            </div>
                            <p className="truncate font-display text-sm font-bold">
                              {item.track.title}{" "}
                              <span className="font-normal text-[#4C4652]">
                                — {item.track.artist}
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              playPop();
                              setTargetChapter(ch);
                              setActiveChapter(ch);
                              startMusic();
                            }}
                            className="inline-flex h-7 shrink-0 items-center gap-1 border-2 border-[#16141A] bg-[#FFE156] px-2 font-mono-nums text-[10px] font-bold uppercase hover:bg-[#ffe980]"
                          >
                            <Play className="h-3 w-3" weight="fill" aria-hidden />
                            Play
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Curated Commercial Crate Browser */}
              <div className="space-y-2 border-t-2 border-[#16141A] pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#4C4652]">
                    Curated Commercial Crate ({CHAPTER_LABELS[effectiveTarget].split("//")[0].trim()})
                  </span>
                  <Input
                    value={crateFilter}
                    onChange={(e) => setCrateFilter(e.target.value)}
                    placeholder="Filter artist, song, mood..."
                    className="h-7 w-48 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-mono-nums text-xs"
                  />
                </div>
                <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredCrate.map((track) => {
                    const active = plan?.assignments[effectiveTarget]?.track.id === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => assignTrack(track, "chapter")}
                        className={cn(
                          "flex items-center justify-between gap-2 border-2 border-[#16141A] p-2 text-left transition-colors",
                          active ? "bg-[#FF7EB6]" : "bg-[#FAF6F0] hover:bg-[#FFE156]",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold">
                            {track.title}
                          </p>
                          <p className="truncate font-mono-nums text-[10px] text-[#4C4652]">
                            {track.artist} · {track.moodTag}
                          </p>
                        </div>
                        {active && <Check className="h-4 w-4 shrink-0" weight="bold" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </TabsContent>

            {/* Tab 2: YouTube Search & URL Paste */}
            <TabsContent value="youtube" className="mt-3 space-y-4">
              {/* Direct Paste URL */}
              <form
                onSubmit={(e) => void handleResolveLink(e, "chapter")}
                className="space-y-2 border-2 border-[#16141A] bg-[#FAF6F0] p-3"
              >
                <label className="flex items-center gap-1.5 font-mono-nums text-xs font-bold uppercase">
                  <LinkSimple className="h-4 w-4" aria-hidden />
                  Paste any YouTube or YouTube Music Link
                </label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={ytLinkInput}
                    onChange={(e) => setYtLinkInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... or youtu.be/..."
                    className="h-9 flex-1 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-mono-nums text-xs"
                  />
                  <Button
                    type="submit"
                    disabled={resolvingLink || !ytLinkInput.trim()}
                    className="y2k-btn h-9 rounded-none bg-[#C8F560] px-3 font-mono-nums text-xs font-bold uppercase text-[#16141A]"
                  >
                    {resolvingLink ? "Loading…" : "Set Slide"}
                  </Button>
                  <Button
                    type="button"
                    disabled={resolvingLink || !ytLinkInput.trim()}
                    onClick={(e) => void handleResolveLink(e, "all")}
                    className="y2k-btn h-9 rounded-none bg-[#FF7EB6] px-3 font-mono-nums text-xs font-bold uppercase text-[#16141A]"
                  >
                    All Slides
                  </Button>
                </div>
                {linkError && (
                  <p className="font-mono-nums text-[11px] font-bold text-[#E5484D]">
                    {linkError}
                  </p>
                )}
              </form>

              {/* Search YouTube */}
              <div className="space-y-2 border-2 border-[#16141A] bg-[#FAF6F0] p-3">
                <form onSubmit={(e) => void handleYoutubeSearch(e)} className="flex gap-2">
                  <Input
                    value={ytQuery}
                    onChange={(e) => setYtQuery(e.target.value)}
                    placeholder="Search any song (e.g. Mitski My Love Mine All Mine)..."
                    className="h-9 flex-1 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-mono-nums text-xs"
                  />
                  <Button
                    type="submit"
                    disabled={searchingYt || !ytQuery.trim()}
                    className="y2k-btn h-9 gap-1 rounded-none bg-[#FFE156] px-3 font-mono-nums text-xs font-bold uppercase text-[#16141A]"
                  >
                    <MagnifyingGlass className="h-3.5 w-3.5" aria-hidden />
                    {searchingYt ? "Searching…" : "Search"}
                  </Button>
                </form>

                {ytWarning && (
                  <p className="border border-[#16141A] bg-[#FFE156]/60 p-2 font-mono-nums text-[11px]">
                    {ytWarning}
                  </p>
                )}

                {ytResults.length > 0 && (
                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {ytResults.map((item) => {
                      const track: MusicTrack = {
                        id: `yt-search-${item.video_id}`,
                        title: item.title,
                        artist: item.author_name,
                        moodTag: "YouTube Search",
                        accentColor: "#8EA8FF",
                        thumbnailUrl: item.thumbnail_url,
                        source: {
                          kind: "youtube",
                          videoId: item.video_id,
                          startSeconds: 0,
                        },
                      };
                      return (
                        <div
                          key={item.video_id}
                          className="flex items-center justify-between gap-2 border-2 border-[#16141A] bg-[#FAF6F0] p-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <YoutubeLogo
                              className="h-5 w-5 shrink-0 text-[#E5484D]"
                              weight="fill"
                              aria-hidden
                            />
                            <div className="min-w-0">
                              <p className="truncate font-display text-xs font-bold">
                                {item.title}
                              </p>
                              <p className="truncate font-mono-nums text-[10px] text-[#4C4652]">
                                {item.author_name}
                                {item.duration_text ? ` · ${item.duration_text}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => assignTrack(track, "chapter")}
                              className="border-2 border-[#16141A] bg-[#C8F560] px-2 py-1 font-mono-nums text-[10px] font-bold uppercase hover:bg-[#d8fa82]"
                            >
                              Slide
                            </button>
                            <button
                              type="button"
                              onClick={() => assignTrack(track, "all")}
                              className="border-2 border-[#16141A] bg-[#FF7EB6] px-2 py-1 font-mono-nums text-[10px] font-bold uppercase hover:bg-[#ff9ac6]"
                            >
                              All
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Tab 3: Local MP3 / M4A / WAV */}
            <TabsContent value="local" className="mt-3 space-y-3">
              <div className="space-y-3 border-2 border-dashed border-[#16141A] bg-[#FAF6F0] p-4 text-center">
                <FileAudio className="mx-auto h-9 w-9 text-[#16141A]" aria-hidden />
                <div className="space-y-1">
                  <p className="font-display text-sm font-extrabold">
                    Drop &ldquo;Our Song&rdquo; (100% Private Local Audio)
                  </p>
                  <p className="font-mono-nums text-xs text-[#4C4652]">
                    Plays directly in your browser from your device (.mp3, .m4a, .wav, .ogg). Nothing is uploaded.
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg"
                  onChange={(e) => handleLocalFilePick(e, "chapter")}
                  className="hidden"
                />

                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="y2k-btn rounded-none bg-[#C8F560] font-mono-nums text-xs font-bold uppercase text-[#16141A]"
                  >
                    Choose Audio for {CHAPTER_LABELS[effectiveTarget].split("//")[0].trim()}
                  </Button>
                </div>

                {currentTrack.source.kind === "local" && (
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <span className="border border-[#16141A] bg-[#FFE156] px-2 py-0.5 font-mono-nums text-[10px] font-bold">
                      Loaded: {currentTrack.source.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => assignTrack(currentTrack, "all")}
                      className="border border-[#16141A] bg-[#FF7EB6] px-2 py-0.5 font-mono-nums text-[10px] font-bold uppercase"
                    >
                      Use for All Slides
                    </button>
                  </div>
                )}

                {localError && (
                  <p className="font-mono-nums text-xs font-bold text-[#E5484D]">
                    {localError}
                  </p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
