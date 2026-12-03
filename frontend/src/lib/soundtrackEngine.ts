import {
  CHAPTER_LABELS,
  SLIDE_CHAPTER_ORDER,
  TRACK_CRATE,
  VIBE_PALETTES,
} from "@/lib/musicCatalog";
import type {
  MusicTrack,
  SlideChapterId,
  SlideTrackAssignment,
  SoundtrackPlan,
  VibePaletteId,
} from "@/types/music";
import type { WrappedReport } from "@/types/wrapped";

export function detectPaletteFromReport(report: WrappedReport): VibePaletteId {
  const title = report.archetype.title.toLowerCase();
  if (title.includes("3 am") || report.late_night_percent >= 22) {
    return "nocturnal_rnb";
  }
  if (title.includes("double-text")) {
    return "chaos_pop";
  }
  if (title.includes("apology")) {
    return "cheeky_indie";
  }
  if (title.includes("instant-reply")) {
    return "electric_crush";
  }
  if (title.includes("comedy")) {
    return "sunny_groove";
  }
  if (title.includes("romantic")) {
    return "dream_romance";
  }
  return "golden_nostalgia";
}

function formatHourShort(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

function reorderForReportSignals(
  chapter: SlideChapterId,
  baseList: MusicTrack[],
  report: WrappedReport,
): { chosen: MusicTrack; alternatives: MusicTrack[]; reason: string } {
  const totalMsgs = Math.max(1, report.total_messages);
  const sorryCount =
    report.word_comparisons.find((w) => w.phrase.toLowerCase().includes("sorry"))
      ?.total ?? 0;
  const loveCount =
    report.word_comparisons.find((w) => w.phrase.toLowerCase().includes("love"))
      ?.total ?? 0;
  const avgMedianReply = Math.round(
    (report.partner_a.median_reply_seconds + report.partner_b.median_reply_seconds) / 2,
  );
  const laughRatio = report.laugh_stats.total_laughs / totalMsgs;

  let ordered = [...baseList];
  let reason = `Matched to ${report.archetype.title}`;

  switch (chapter) {
    case "cover": {
      reason = `${report.total_messages.toLocaleString()} messages · ${report.archetype.badge}`;
      break;
    }
    case "big_picture": {
      reason = `${report.longest_streak_days}-day streak energy`;
      break;
    }
    case "obsession": {
      const shareA = Math.round((report.partner_a.message_count / totalMsgs) * 100);
      const leader =
        shareA >= 50 ? report.partner_a_label : report.partner_b_label;
      if (avgMedianReply > 0 && avgMedianReply <= 120) {
        ordered = prioritize(ordered, TRACK_CRATE.espresso);
        reason = `${leader} leading · ${avgMedianReply}s median reply`;
      } else {
        reason = `${leader}'s yapping era`;
      }
      break;
    }
    case "word_tracker": {
      if (loveCount > sorryCount && loveCount > 0) {
        ordered = prioritize(ordered, TRACK_CRATE.lover, TRACK_CRATE.bestPart);
        reason = `${loveCount.toLocaleString()} "love" drops in chat`;
      } else if (sorryCount > 0) {
        ordered = prioritize(ordered, TRACK_CRATE.fromTheStart, TRACK_CRATE.glueSong);
        reason = `${sorryCount.toLocaleString()} "sorry" sightings`;
      } else {
        const topWord = report.word_comparisons[0];
        reason = topWord
          ? `#1 tracked phrase: "${topWord.phrase}"`
          : "Signature phrase soundtrack";
      }
      break;
    }
    case "laugh_meter": {
      if (laughRatio >= 0.12 || report.laugh_stats.total_laughs >= 150) {
        ordered = prioritize(ordered, TRACK_CRATE.treasure, TRACK_CRATE.espresso);
      }
      reason = `${report.laugh_stats.total_laughs.toLocaleString()} laughs logged`;
      break;
    }
    case "night_owl": {
      if (report.late_night_percent >= 18) {
        ordered = prioritize(ordered, TRACK_CRATE.nights, TRACK_CRATE.afterHours);
      }
      reason = `${report.late_night_percent.toFixed(1)}% late-night · Peak ${formatHourShort(report.peak_hour)}`;
      break;
    }
    case "funny_chaos": {
      const chaoticCount = report.funny_moments.most_chaotic_minute?.message_count ?? 0;
      if (chaoticCount >= 12) {
        ordered = prioritize(ordered, TRACK_CRATE.charli360, TRACK_CRATE.blindingLights);
        reason = `${chaoticCount} texts in 1 chaotic minute`;
      } else if (chaoticCount > 0) {
        reason = `${chaoticCount} texts in 1 minute`;
      } else {
        reason = "Unhinged chat archive";
      }
      break;
    }
    case "archetype": {
      reason = `${report.archetype.title} finale`;
      break;
    }
    case "bento": {
      reason = `Scrapbook radio · ${report.partner_a_label} & ${report.partner_b_label}`;
      break;
    }
  }

  return {
    chosen: ordered[0],
    alternatives: ordered,
    reason,
  };
}

function prioritize(list: MusicTrack[], ...preferred: MusicTrack[]): MusicTrack[] {
  const result: MusicTrack[] = [];
  for (const item of [...preferred, ...list]) {
    if (!result.some((existing) => existing.id === item.id)) {
      result.push(item);
    }
  }
  return result;
}

export function buildSoundtrackPlan(report: WrappedReport): SoundtrackPlan {
  const paletteId = detectPaletteFromReport(report);
  const preset = VIBE_PALETTES[paletteId];

  const assignments = {} as Record<SlideChapterId, SlideTrackAssignment>;

  SLIDE_CHAPTER_ORDER.forEach((chapter, slideIndex) => {
    const baseTracks = preset.chapters[chapter];
    const { chosen, alternatives, reason } = reorderForReportSignals(
      chapter,
      baseTracks,
      report,
    );
    assignments[chapter] = {
      chapter,
      slideIndex,
      chapterLabel: CHAPTER_LABELS[chapter],
      matchReason: reason,
      track: chosen,
      alternatives,
    };
  });

  return {
    paletteId,
    paletteName: preset.name,
    paletteTagline: preset.tagline,
    assignments,
  };
}
