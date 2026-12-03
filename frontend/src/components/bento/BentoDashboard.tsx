import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowCounterClockwise,
  MagnifyingGlass,
  MusicNote,
  MusicNotesSimple,
  Play,
  SpeakerHigh,
  SpeakerX,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { ShareCardPreview } from "@/components/bento/ShareCardPreview";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { ChatBubble, DesktopWindow } from "@/components/y2k/DomainArtifacts";
import { MiniNowPlayingBar } from "@/components/music/MiniNowPlayingBar";
import { checkWordPhrase } from "@/lib/api";
import { useMusic } from "@/lib/music";
import { formatDuration, formatHour } from "@/lib/utils";
import { useSound } from "@/lib/sound";
import type { AnalyzeRequest, WordComparison, WrappedReport } from "@/types/wrapped";

interface BentoDashboardProps {
  report: WrappedReport;
  analyzeContext: AnalyzeRequest;
  onReplayStory: () => void;
  onNewUpload: () => void;
}

export function BentoDashboard({
  report,
  analyzeContext,
  onReplayStory,
  onNewUpload,
}: BentoDashboardProps) {
  const prefersReduced = useReducedMotion();
  const {
    enabled: soundEnabled,
    toggle: toggleSound,
    playPop,
    playTap,
  } = useSound();
  const { musicPlaying, toggleMusic, setActiveChapter } = useMusic();

  useEffect(() => {
    setActiveChapter("bento");
  }, [setActiveChapter]);

  const [wordQuery, setWordQuery] = useState("");
  const [wordList, setWordList] = useState<WordComparison[]>(report.word_comparisons);
  const [checkingWord, setCheckingWord] = useState(false);
  const [wordError, setWordError] = useState<string | null>(null);

  const topEmoji = report.top_emojis[0];
  const maxMonthly = Math.max(
    1,
    ...report.monthly_trend.map((m) => m.partner_a + m.partner_b),
  );
  const lateReplier =
    report.partner_a.late_replies_count !== report.partner_b.late_replies_count
      ? report.partner_a.late_replies_count > report.partner_b.late_replies_count
        ? report.partner_a
        : report.partner_b
      : report.partner_a.slowest_reply_seconds >= report.partner_b.slowest_reply_seconds
        ? report.partner_a
        : report.partner_b;

  const handleCheckWord = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = wordQuery.trim();
    if (!clean || checkingWord) return;
    setCheckingWord(true);
    setWordError(null);
    playTap();
    try {
      const res = await checkWordPhrase({
        upload_id: analyzeContext.upload_id,
        thread_ids: analyzeContext.thread_ids,
        partner_a_aliases: analyzeContext.partner_a_aliases,
        partner_b_aliases: analyzeContext.partner_b_aliases,
        year_filter: analyzeContext.year_filter,
        phrase: clean,
      });
      playPop();
      setWordList((prev) => [
        res,
        ...prev.filter((item) => item.phrase.toLowerCase() !== res.phrase.toLowerCase()),
      ]);
      setWordQuery("");
    } catch (err) {
      setWordError(err instanceof Error ? err.message : "Could not search that phrase");
    } finally {
      setCheckingWord(false);
    }
  };

  return (
    <div className="y2k-grain relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-[#FAF6F0] text-[#16141A]">
      <div
        aria-hidden="true"
        className="y2k-halftone pointer-events-none absolute right-0 top-0 h-56 w-56 opacity-45"
      />

      <header className="page-shell relative z-10 flex items-center justify-between gap-2 py-2 sm:flex-wrap sm:gap-3 sm:py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 sm:flex-wrap sm:gap-2">
            <span className="border-2 border-[#16141A] bg-[#C8F560] px-1.5 py-0.5 font-mono-nums text-[10px] font-bold uppercase shadow-[2px_2px_0px_#16141A] sm:px-2.5 sm:text-xs">
              {report.year_label}
            </span>
            <span className="truncate border-2 border-[#16141A] bg-[#FF7EB6] px-1.5 py-0.5 font-mono-nums text-[10px] font-bold uppercase shadow-[2px_2px_0px_#16141A] sm:px-2.5 sm:text-xs">
              {report.archetype.title}
            </span>
          </div>
          <h1 className="mt-1 truncate font-display text-base font-extrabold tracking-tight text-[#16141A] sm:mt-1.5 sm:text-phi-title">
            {report.partner_a_label} &amp; {report.partner_b_label}
            <span className="hidden sm:inline"> · Scrapbook Board</span>
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:flex-wrap sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleMusic}
            aria-label={musicPlaying ? "Pause music" : "Play music"}
            className="y2k-btn h-8 gap-1.5 rounded-none bg-[#FAF6F0] px-2 font-mono-nums text-[11px] font-bold hover:bg-[#FFE156] sm:h-9 sm:px-3 sm:text-xs"
          >
            {musicPlaying ? (
              <MusicNotesSimple className="h-4 w-4" weight="fill" aria-hidden />
            ) : (
              <MusicNote className="h-4 w-4" aria-hidden />
            )}
            <span className="hidden sm:inline">{musicPlaying ? "MUSIC ON" : "MUSIC"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute audio" : "Enable audio"}
            className="y2k-btn hidden h-8 rounded-none bg-[#FAF6F0] px-2 text-xs hover:bg-[#C8F560] sm:inline-flex sm:h-9 sm:px-2.5"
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
            onClick={() => {
              playPop();
              onReplayStory();
            }}
            aria-label="Replay story"
            className="y2k-btn h-8 gap-1 rounded-none bg-[#8EA8FF] px-2 font-mono-nums text-[11px] font-bold uppercase text-[#16141A] hover:bg-[#a6bcff] sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Play className="h-3.5 w-3.5" weight="fill" aria-hidden />
            <span className="hidden sm:inline">Replay 9:16 Story</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              playTap();
              onNewUpload();
            }}
            aria-label="New chat"
            className="y2k-btn h-8 gap-1 rounded-none bg-[#FFE156] px-2 font-mono-nums text-[11px] font-bold uppercase text-[#16141A] hover:bg-[#ffe980] sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <ArrowCounterClockwise className="h-3.5 w-3.5" weight="bold" aria-hidden />
            <span className="hidden sm:inline">New Chat</span>
          </Button>
        </div>
      </header>

      <div className="page-shell relative z-10 mb-3">
        <MiniNowPlayingBar variant="light" />
      </div>

      <main className="page-shell relative z-10 flex flex-1 flex-col pb-8">
        <Tabs
          defaultValue="board"
          onValueChange={() => playTap()}
          className="flex flex-1 flex-col"
        >
          <TabsList className="mb-4 w-fit rounded-none border-2 border-[#16141A] bg-[#EFE9DF] p-1 shadow-[3px_3px_0px_#16141A]">
            <TabsTrigger
              value="board"
              className="rounded-none font-mono-nums text-xs font-bold uppercase data-[state=active]:border-2 data-[state=active]:border-[#16141A] data-[state=active]:bg-[#C8F560]"
            >
              Memory Board
            </TabsTrigger>
            <TabsTrigger
              value="share"
              className="rounded-none font-mono-nums text-xs font-bold uppercase data-[state=active]:border-2 data-[state=active]:border-[#16141A] data-[state=active]:bg-[#FF7EB6]"
            >
              9:16 Story Card
            </TabsTrigger>
          </TabsList>

          <TabsContent value="board" className="mt-0 flex-1 space-y-5">
            {/* Top 5-metric Y2K blocks */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-2 gap-4 lg:grid-cols-5"
            >
              <div className="y2k-box bg-[#C8F560] p-4">
                <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider">
                  Total Messages
                </p>
                <div className="mt-1 font-display text-2xl font-extrabold">
                  <RollingNumber value={report.total_messages} delay={60} />
                </div>
                <p className="mt-0.5 font-mono-nums text-[11px] font-medium">
                  {report.days_talked} active days
                </p>
              </div>

              <div className="y2k-box bg-[#FFE156] p-4">
                <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider">
                  Best Streak
                </p>
                <div className="mt-1 font-display text-2xl font-extrabold">
                  <RollingNumber value={report.longest_streak_days} delay={100} suffix=" days" />
                </div>
                <p className="mt-0.5 truncate font-mono-nums text-[11px] font-medium">
                  {report.longest_streak_range}
                </p>
              </div>

              <div className="y2k-box bg-[#FF7EB6] p-4">
                <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider">
                  Top Emoji &amp; Laughs
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl">{topEmoji ? topEmoji.emoji : "♡"}</span>
                  <span className="font-mono-nums text-sm font-bold">
                    {topEmoji ? `${topEmoji.count.toLocaleString()}×` : ""}
                  </span>
                </div>
                <p className="mt-0.5 font-mono-nums text-[11px] font-medium">
                  {report.laugh_stats.total_laughs.toLocaleString()} laughs
                </p>
              </div>

              <div className="y2k-box bg-[#8EA8FF] p-4">
                <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider">
                  Peak Chat Hour
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold">
                  {formatHour(report.peak_hour)}
                </p>
                <p className="mt-0.5 font-mono-nums text-[11px] font-medium">
                  {report.late_night_percent}% late night
                </p>
              </div>

              <div className="y2k-box col-span-2 bg-[#FAF6F0] p-4 lg:col-span-1">
                <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#4C4652]">
                  Median Reply Pace
                </p>
                <p className="mt-1.5 truncate font-mono-nums text-xs font-bold">
                  {report.partner_a_label}: {formatDuration(report.partner_a.median_reply_seconds)}
                </p>
                <p className="mt-0.5 truncate font-mono-nums text-xs font-bold">
                  {report.partner_b_label}: {formatDuration(report.partner_b.median_reply_seconds)}
                </p>
              </div>
            </motion.div>

            {/* Ghosted Days & Late Replier Callouts */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="y2k-box flex items-center justify-between gap-4 bg-[#18151A] p-4 text-[#FAF6F0]">
                <div className="min-w-0">
                  <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#8EA8FF]">
                    Ghosted Days (Days You Didn&apos;t Talk)
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-extrabold text-[#C8F560]">
                      <RollingNumber value={report.ghosted_days} delay={120} suffix=" days" />
                    </span>
                    <span className="font-mono-nums text-xs text-[#FAF6F0]/75">
                      of {report.total_span_days} span days
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono-nums text-[11px] text-[#FAF6F0]/85">
                    Longest dry spell:{" "}
                    {report.longest_ghost_streak_days > 0
                      ? `${report.longest_ghost_streak_days}d (${report.longest_ghost_streak_range})`
                      : "0d — talked every single day"}
                  </p>
                </div>
                <PixelSticker kind="ghost" color="#FAF6F0" size={44} animateFloat={false} />
              </div>

              <div className="y2k-box flex items-center justify-between gap-4 bg-[#FFE156] p-4 text-[#16141A]">
                <div className="min-w-0">
                  <p className="font-mono-nums text-[10px] font-bold uppercase tracking-wider">
                    Who Replies Late the Most (30m+ Wait)
                  </p>
                  <p className="mt-1 truncate font-display text-2xl font-extrabold">
                    {lateReplier.label} · {lateReplier.late_replies_count}× late
                  </p>
                  <p className="mt-1 truncate font-mono-nums text-[11px] font-bold">
                    {report.partner_a_label}: {report.partner_a.late_replies_count}× (max{" "}
                    {formatDuration(report.partner_a.slowest_reply_seconds)}) ·{" "}
                    {report.partner_b_label}: {report.partner_b.late_replies_count}× (max{" "}
                    {formatDuration(report.partner_b.slowest_reply_seconds)})
                  </p>
                </div>
                <PixelSticker kind="clock" color="#FF7EB6" size={44} animateFloat={false} />
              </div>
            </div>

            {/* Word Radar + Monthly Rhythm & Favorite Moments */}
            <div className="grid-golden gap-5">
              <DesktopWindow
                title="WORD_RADAR.EXE // SEARCH ANY INSIDE JOKE"
                headerBg="#FFE156"
                bodyBg="#FAF6F0"
                bodyClassName="flex flex-col space-y-3 p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono-nums text-xs text-[#4C4652]">
                    Matches cute spellings automatically (&ldquo;luv you&rdquo;, &ldquo;lob you&rdquo;, &ldquo;sry&rdquo;)
                  </p>
                  <PixelSticker kind="spark" color="#FF7EB6" size={26} animateFloat={false} />
                </div>

                <form onSubmit={handleCheckWord} className="flex gap-2">
                  <Input
                    value={wordQuery}
                    onChange={(e) => setWordQuery(e.target.value)}
                    placeholder="Try love you, sorry, miss you, or an inside joke..."
                    className="h-9 rounded-none border-2 border-[#16141A] bg-[#FAF6F0] font-mono-nums text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={checkingWord || !wordQuery.trim()}
                    className="y2k-btn h-9 gap-1.5 rounded-none bg-[#C8F560] px-4 font-mono-nums text-xs font-bold uppercase text-[#16141A] hover:bg-[#d8fa82]"
                  >
                    <MagnifyingGlass className="h-3.5 w-3.5" weight="bold" aria-hidden />
                    {checkingWord ? "…" : "Count"}
                  </Button>
                </form>

                {wordError && (
                  <p className="font-mono-nums text-xs font-bold text-[#E5484D]">{wordError}</p>
                )}

                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {wordList.map((w) => {
                    const tot = Math.max(1, w.total);
                    const aPct = Math.round((w.partner_a_count / tot) * 100);
                    return (
                      <div
                        key={w.phrase}
                        className="border-2 border-[#16141A] bg-[#EFE9DF] p-2.5"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-display font-extrabold">
                            &ldquo;{w.phrase}&rdquo;
                          </span>
                          <span className="shrink-0 font-mono-nums text-[11px] font-bold">
                            {report.partner_a_label} {w.partner_a_count} · {report.partner_b_label}{" "}
                            {w.partner_b_count}
                          </span>
                        </div>
                        <div className="flex h-2.5 w-full overflow-hidden border border-[#16141A] bg-[#FAF6F0]">
                          <div className="h-full bg-[#FF7EB6]" style={{ width: `${aPct}%` }} />
                          <div className="h-full bg-[#C8F560]" style={{ width: `${100 - aPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </DesktopWindow>

              <div className="space-y-4">
                <DesktopWindow
                  title="MONTHLY_RHYTHM.EXE"
                  headerBg="#8EA8FF"
                  bodyBg="#FAF6F0"
                  bodyClassName="p-4"
                >
                  <div className="mb-2 flex items-center justify-between font-mono-nums text-[10px] font-bold uppercase">
                    <span className="flex items-center gap-2">
                      <span className="inline-block h-2.5 w-2.5 border border-[#16141A] bg-[#FF7EB6]" />
                      {report.partner_a_label}
                      <span className="inline-block h-2.5 w-2.5 border border-[#16141A] bg-[#C8F560]" />
                      {report.partner_b_label}
                    </span>
                    <span>MSGS / MO</span>
                  </div>
                  <div className="flex items-end gap-1.5 border-b-2 border-[#16141A] pb-1">
                    {report.monthly_trend.map((m) => {
                      const sum = m.partner_a + m.partner_b;
                      const hPct = sum === 0 ? 0 : Math.max(8, Math.round((sum / maxMonthly) * 100));
                      const aShare = sum > 0 ? Math.round((m.partner_a / sum) * 100) : 50;
                      return (
                        <div
                          key={m.month}
                          title={`${m.month}: ${sum.toLocaleString()} msgs (${report.partner_a_label}: ${m.partner_a}, ${report.partner_b_label}: ${m.partner_b})`}
                          className="flex min-w-0 flex-1 flex-col items-center gap-1"
                        >
                          <div className="flex h-24 w-full items-end">
                            <div
                              className="flex w-full flex-col justify-end overflow-hidden border border-[#16141A] bg-[#EFE9DF]"
                              style={{ height: `${hPct}%` }}
                            >
                              <div className="w-full bg-[#C8F560]" style={{ height: `${100 - aShare}%` }} />
                              <div className="w-full bg-[#FF7EB6]" style={{ height: `${aShare}%` }} />
                            </div>
                          </div>
                          <span className="font-mono-nums text-[10px] font-bold">
                            {m.month.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </DesktopWindow>

                {/* Favorite Moments directly on canvas as ChatBubbles */}
                <div className="space-y-2.5">
                  {report.funny_moments.slowest_reply && (
                    <ChatBubble
                      sender={`SLOWEST REPLY (${formatDuration(report.funny_moments.slowest_reply.seconds)}) · ${report.funny_moments.slowest_reply.responder}`}
                      text={`"${report.funny_moments.slowest_reply.reply.text}"`}
                      bgColor="#8EA8FF"
                      reactionKind="ghost"
                    />
                  )}
                  {report.funny_moments.longest_silence && (
                    <ChatBubble
                      sender={`LONGEST PAUSE (${report.funny_moments.longest_silence.gap_hours}H) · BROKEN BY ${report.funny_moments.longest_silence.breaker}`}
                      text={`"${report.funny_moments.longest_silence.comeback_message.text}"`}
                      bgColor="#FFE156"
                      reactionKind="clock"
                    />
                  )}
                  {report.funny_moments.most_reacted_message && (
                    <ChatBubble
                      sender={`MOST LOVED MESSAGE (${report.funny_moments.most_reacted_message.emojis.join(" ")}) · ${report.funny_moments.most_reacted_message.message.sender}`}
                      text={`"${report.funny_moments.most_reacted_message.message.text}"`}
                      align="right"
                      bgColor="#FF7EB6"
                      reactionKind="heart"
                    />
                  )}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="share" className="mt-0 flex-1">
            <ShareCardPreview report={report} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
