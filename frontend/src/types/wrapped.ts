export type Platform = "whatsapp" | "instagram" | "imessage";

export interface ThreadSummary {
  id: string;
  title: string;
  platform: Platform;
  participants: string[];
  message_count: number;
  first_message_at: string | null;
  last_message_at: string | null;
  years: number[];
}

export interface InspectResponse {
  upload_id: string;
  detected_platforms: Platform[];
  threads: ThreadSummary[];
  available_years: number[];
  warnings: string[];
}

export interface AnalyzeRequest {
  upload_id: string;
  thread_ids: string[];
  partner_a_aliases: string[];
  partner_b_aliases: string[];
  partner_a_label: string;
  partner_b_label: string;
  year_filter: number | null;
  tracked_words: string[];
}

export interface WordComparison {
  phrase: string;
  partner_a_count: number;
  partner_b_count: number;
  total: number;
}

export interface EmojiStat {
  emoji: string;
  count: number;
}

export interface PartnerStats {
  label: string;
  message_count: number;
  word_count: number;
  avg_words_per_message: number;
  media_count: number;
  initiations: number;
  avg_reply_seconds: number;
  median_reply_seconds: number;
  late_replies_count: number;
  slowest_reply_seconds: number;
  max_double_text_streak: number;
  double_text_bursts: number;
  reactions_given: number;
  reactions_received: number;
  top_emojis: EmojiStat[];
}

export interface MessageSnippet {
  sender: string;
  text: string;
  timestamp: string;
  platform: Platform;
}

export interface PeakDayStat {
  date: string;
  count: number;
  partner_a_count: number;
  partner_b_count: number;
  sample_quote: MessageSnippet | null;
}

export interface LaughTypeStat {
  label: string;
  count: number;
}

export interface LaughStats {
  total_laughs: number;
  partner_a_laughs: number;
  partner_b_laughs: number;
  breakdown: LaughTypeStat[];
}

export interface MonologueMoment {
  sender: string;
  word_count: number;
  char_count: number;
  preview: string;
  timestamp: string;
}

export interface ChaoticMinuteMoment {
  window_start: string;
  message_count: number;
  messages: MessageSnippet[];
}

export interface ReplySpeedMoment {
  responder: string;
  seconds: number;
  prompt: MessageSnippet;
  reply: MessageSnippet;
}

export interface SilenceMoment {
  gap_hours: number;
  breaker: string;
  comeback_message: MessageSnippet;
}

export interface ReactedMoment {
  message: MessageSnippet;
  reaction_count: number;
  emojis: string[];
}

export interface FunnyMoments {
  longest_monologue: MonologueMoment | null;
  most_chaotic_minute: ChaoticMinuteMoment | null;
  fastest_reply: ReplySpeedMoment | null;
  slowest_reply: ReplySpeedMoment | null;
  longest_silence: SilenceMoment | null;
  most_reacted_message: ReactedMoment | null;
}

export interface MonthlyCount {
  month: string;
  partner_a: number;
  partner_b: number;
}

export interface CoupleArchetype {
  title: string;
  badge: string;
  tagline: string;
  description: string;
  traits: string[];
}

export interface WrappedReport {
  partner_a_label: string;
  partner_b_label: string;
  platforms: Platform[];
  date_start: string;
  date_end: string;
  year_label: string;
  total_messages: number;
  total_words: number;
  days_talked: number;
  ghosted_days: number;
  total_span_days: number;
  longest_streak_days: number;
  longest_streak_range: string;
  longest_ghost_streak_days: number;
  longest_ghost_streak_range: string;
  peak_day: PeakDayStat;
  partner_a: PartnerStats;
  partner_b: PartnerStats;
  top_emojis: EmojiStat[];
  word_comparisons: WordComparison[];
  laugh_stats: LaughStats;
  hourly_heatmap: number[][];
  peak_hour: number;
  late_night_percent: number;
  late_night_highlights: MessageSnippet[];
  funny_moments: FunnyMoments;
  monthly_trend: MonthlyCount[];
  archetype: CoupleArchetype;
}

export interface DemoBundle {
  inspect: InspectResponse;
  report: WrappedReport;
}
