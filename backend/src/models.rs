use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[serde(rename_all = "snake_case")]
pub enum Platform {
    Whatsapp,
    Instagram,
    Imessage,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Reaction {
    pub actor: String,
    pub emoji: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnifiedMessage {
    pub timestamp: DateTime<Utc>,
    pub sender: String,
    pub text: String,
    pub is_media: bool,
    pub platform: Platform,
    pub reactions: Vec<Reaction>,
}

#[derive(Debug, Clone)]
pub struct ThreadData {
    pub id: String,
    pub title: String,
    pub platform: Platform,
    pub participants: Vec<String>,
    pub messages: Vec<UnifiedMessage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ThreadSummary {
    pub id: String,
    pub title: String,
    pub platform: Platform,
    pub participants: Vec<String>,
    pub message_count: usize,
    pub first_message_at: Option<DateTime<Utc>>,
    pub last_message_at: Option<DateTime<Utc>>,
    pub years: Vec<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InspectResponse {
    pub upload_id: String,
    pub detected_platforms: Vec<Platform>,
    pub threads: Vec<ThreadSummary>,
    pub available_years: Vec<i32>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnalyzeRequest {
    pub upload_id: String,
    pub thread_ids: Vec<String>,
    pub partner_a_aliases: Vec<String>,
    pub partner_b_aliases: Vec<String>,
    pub partner_a_label: String,
    pub partner_b_label: String,
    pub year_filter: Option<i32>,
    pub tracked_words: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WordCheckRequest {
    pub upload_id: String,
    pub thread_ids: Vec<String>,
    pub partner_a_aliases: Vec<String>,
    pub partner_b_aliases: Vec<String>,
    pub year_filter: Option<i32>,
    pub phrase: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WordComparison {
    pub phrase: String,
    pub partner_a_count: u64,
    pub partner_b_count: u64,
    pub total: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmojiStat {
    pub emoji: String,
    pub count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartnerStats {
    pub label: String,
    pub message_count: u64,
    pub word_count: u64,
    pub avg_words_per_message: f64,
    pub media_count: u64,
    pub initiations: u64,
    pub avg_reply_seconds: u64,
    pub median_reply_seconds: u64,
    pub late_replies_count: u64,
    pub slowest_reply_seconds: u64,
    pub max_double_text_streak: u64,
    pub double_text_bursts: u64,
    pub reactions_given: u64,
    pub reactions_received: u64,
    pub top_emojis: Vec<EmojiStat>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PeakDayStat {
    pub date: String,
    pub count: u64,
    pub partner_a_count: u64,
    pub partner_b_count: u64,
    pub sample_quote: Option<MessageSnippet>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MessageSnippet {
    pub sender: String,
    pub text: String,
    pub timestamp: DateTime<Utc>,
    pub platform: Platform,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LaughTypeStat {
    pub label: String,
    pub count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LaughStats {
    pub total_laughs: u64,
    pub partner_a_laughs: u64,
    pub partner_b_laughs: u64,
    pub breakdown: Vec<LaughTypeStat>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonologueMoment {
    pub sender: String,
    pub word_count: usize,
    pub char_count: usize,
    pub preview: String,
    pub timestamp: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChaoticMinuteMoment {
    pub window_start: DateTime<Utc>,
    pub message_count: usize,
    pub messages: Vec<MessageSnippet>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReplySpeedMoment {
    pub responder: String,
    pub seconds: i64,
    pub prompt: MessageSnippet,
    pub reply: MessageSnippet,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SilenceMoment {
    pub gap_hours: i64,
    pub breaker: String,
    pub comeback_message: MessageSnippet,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReactedMoment {
    pub message: MessageSnippet,
    pub reaction_count: usize,
    pub emojis: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FunnyMoments {
    pub longest_monologue: Option<MonologueMoment>,
    pub most_chaotic_minute: Option<ChaoticMinuteMoment>,
    pub fastest_reply: Option<ReplySpeedMoment>,
    pub slowest_reply: Option<ReplySpeedMoment>,
    pub longest_silence: Option<SilenceMoment>,
    pub most_reacted_message: Option<ReactedMoment>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonthlyCount {
    pub month: String,
    pub partner_a: u64,
    pub partner_b: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoupleArchetype {
    pub title: String,
    pub badge: String,
    pub tagline: String,
    pub description: String,
    pub traits: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WrappedReport {
    pub partner_a_label: String,
    pub partner_b_label: String,
    pub platforms: Vec<Platform>,
    pub date_start: DateTime<Utc>,
    pub date_end: DateTime<Utc>,
    pub year_label: String,
    pub total_messages: u64,
    pub total_words: u64,
    pub days_talked: u64,
    pub ghosted_days: u64,
    pub total_span_days: i64,
    pub longest_streak_days: u64,
    pub longest_streak_range: String,
    pub longest_ghost_streak_days: u64,
    pub longest_ghost_streak_range: String,
    pub peak_day: PeakDayStat,
    pub partner_a: PartnerStats,
    pub partner_b: PartnerStats,
    pub top_emojis: Vec<EmojiStat>,
    pub word_comparisons: Vec<WordComparison>,
    pub laugh_stats: LaughStats,
    pub hourly_heatmap: Vec<Vec<u32>>,
    pub peak_hour: u8,
    pub late_night_percent: f64,
    pub late_night_highlights: Vec<MessageSnippet>,
    pub funny_moments: FunnyMoments,
    pub monthly_trend: Vec<MonthlyCount>,
    pub archetype: CoupleArchetype,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DemoBundle {
    pub inspect: InspectResponse,
    pub report: WrappedReport,
}
