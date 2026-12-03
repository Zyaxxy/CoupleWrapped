use std::collections::{BTreeMap, BTreeSet, HashMap};

use chrono::{DateTime, Datelike, Duration, NaiveDate, Timelike, Utc};
#[cfg(feature = "server")]
use rayon::prelude::*;
use regex::Regex;
use unicode_segmentation::UnicodeSegmentation;

use crate::analyzer::{MappedMessage, PartnerRole};
use crate::models::{
    EmojiStat, LaughStats, LaughTypeStat, MessageSnippet, MonthlyCount, PartnerStats, PeakDayStat,
    WordComparison,
};

pub struct CoreStatsOutput {
    pub date_start: DateTime<Utc>,
    pub date_end: DateTime<Utc>,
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
    pub monthly_trend: Vec<MonthlyCount>,
}

const INITIATION_GAP_SECS: i64 = 4 * 3600;
const MAX_REPLY_WINDOW_SECS: i64 = 12 * 3600;
const LATE_REPLY_THRESHOLD_SECS: i64 = 30 * 60;

pub fn compute_core_stats(
    mapped: &[MappedMessage<'_>],
    label_a: &str,
    label_b: &str,
    tracked_words: &[String],
) -> CoreStatsOutput {
    let date_start = mapped.first().map(|m| m.msg.timestamp).unwrap_or_else(Utc::now);
    let date_end = mapped.last().map(|m| m.msg.timestamp).unwrap_or_else(Utc::now);
    let total_span_days = (date_end.date_naive() - date_start.date_naive()).num_days().max(0) + 1;

    let mut msg_a = 0u64;
    let mut msg_b = 0u64;
    let mut words_a = 0u64;
    let mut words_b = 0u64;
    let mut media_a = 0u64;
    let mut media_b = 0u64;
    let mut init_a = 0u64;
    let mut init_b = 0u64;
    let mut reply_secs_a: Vec<i64> = Vec::new();
    let mut reply_secs_b: Vec<i64> = Vec::new();
    let mut late_replies_a = 0u64;
    let mut late_replies_b = 0u64;
    let mut slowest_reply_a = 0u64;
    let mut slowest_reply_b = 0u64;
    let mut max_dt_a = 0u64;
    let mut max_dt_b = 0u64;
    let mut bursts_a = 0u64;
    let mut bursts_b = 0u64;
    let mut react_given_a = 0u64;
    let mut react_given_b = 0u64;
    let mut react_recv_a = 0u64;
    let mut react_recv_b = 0u64;

    let mut emoji_a: HashMap<String, u64> = HashMap::new();
    let mut emoji_b: HashMap<String, u64> = HashMap::new();

    let mut active_days: BTreeSet<NaiveDate> = BTreeSet::new();
    let mut day_counts: HashMap<NaiveDate, (u64, u64, u64)> = HashMap::new();
    let mut day_best_quote: HashMap<NaiveDate, (usize, MessageSnippet)> = HashMap::new();
    let mut monthly_map: BTreeMap<String, (u64, u64)> = BTreeMap::new();
    let mut heatmap = vec![vec![0u32; 24]; 7];
    let mut hour_totals = [0u64; 24];
    let mut late_night_count = 0u64;
    let mut late_night_candidates: Vec<(i32, MessageSnippet)> = Vec::new();

    let mut prev_role: Option<PartnerRole> = None;
    let mut prev_ts: Option<DateTime<Utc>> = None;
    let mut current_streak_role: Option<PartnerRole> = None;
    let mut current_run = 0u64;

    // Laugh tracking
    let mut laughs_a = 0u64;
    let mut laughs_b = 0u64;
    let mut laugh_haha = 0u64;
    let mut laugh_lmao = 0u64;
    let mut laugh_lol = 0u64;
    let mut laugh_emoji = 0u64;

    for item in mapped {
        let msg = item.msg;
        let wc = count_words(&msg.text);
        let day = msg.timestamp.date_naive();
        active_days.insert(day);

        let entry = day_counts.entry(day).or_insert((0, 0, 0));
        entry.0 += 1;

        let month_key = msg.timestamp.format("%Y-%m").to_string();
        let m_entry = monthly_map.entry(month_key).or_insert((0, 0));

        let weekday_idx = msg.timestamp.weekday().num_days_from_monday() as usize;
        let hour = msg.timestamp.hour() as usize;
        heatmap[weekday_idx][hour] += 1;
        hour_totals[hour] += 1;

        let sender_display = match item.role {
            PartnerRole::A => label_a,
            PartnerRole::B => label_b,
        };

        if (0..=4).contains(&hour) {
            late_night_count += 1;
            if !msg.text.trim().is_empty() && (4..=40).contains(&wc) {
                let score = (msg.reactions.len() as i32 * 5)
                    + (if msg.text.contains('?') || msg.text.contains('!') { 3 } else { 0 })
                    + (if hour == 2 || hour == 3 { 4 } else { 1 });
                late_night_candidates.push((
                    score,
                    MessageSnippet {
                        sender: sender_display.to_string(),
                        text: msg.text.clone(),
                        timestamp: msg.timestamp,
                        platform: msg.platform,
                    },
                ));
            }
        }

        if (3..=30).contains(&wc) && !msg.text.trim().is_empty() {
            let q_score = wc + msg.reactions.len() * 6;
            let replace = day_best_quote
                .get(&day)
                .is_none_or(|(best_s, _)| q_score > *best_s);
            if replace {
                day_best_quote.insert(
                    day,
                    (
                        q_score,
                        MessageSnippet {
                            sender: sender_display.to_string(),
                            text: msg.text.clone(),
                            timestamp: msg.timestamp,
                            platform: msg.platform,
                        },
                    ),
                );
            }
        }

        // Reaction stats (note: we map reaction actor loosely by checking first char / alias or opposite partner)
        let recv_count = msg.reactions.len() as u64;
        match item.role {
            PartnerRole::A => {
                msg_a += 1;
                words_a += wc as u64;
                if msg.is_media {
                    media_a += 1;
                }
                entry.1 += 1;
                m_entry.0 += 1;
                react_recv_a += recv_count;
                react_given_b += recv_count;
                collect_emojis(&msg.text, &mut emoji_a);
            }
            PartnerRole::B => {
                msg_b += 1;
                words_b += wc as u64;
                if msg.is_media {
                    media_b += 1;
                }
                entry.2 += 1;
                m_entry.1 += 1;
                react_recv_b += recv_count;
                react_given_a += recv_count;
                collect_emojis(&msg.text, &mut emoji_b);
            }
        }

        // Conversation initiation & reply latencies
        match (prev_role, prev_ts) {
            (None, None) => match item.role {
                PartnerRole::A => init_a += 1,
                PartnerRole::B => init_b += 1,
            },
            (Some(pr), Some(pts)) => {
                let delta = (msg.timestamp - pts).num_seconds().max(0);
                if delta >= INITIATION_GAP_SECS {
                    match item.role {
                        PartnerRole::A => init_a += 1,
                        PartnerRole::B => init_b += 1,
                    }
                } else if pr != item.role && delta <= MAX_REPLY_WINDOW_SECS {
                    match item.role {
                        PartnerRole::A => reply_secs_a.push(delta),
                        PartnerRole::B => reply_secs_b.push(delta),
                    }
                }

                if pr != item.role && delta <= MAX_REPLY_WINDOW_SECS {
                    let delta_u = delta as u64;
                    match item.role {
                        PartnerRole::A => {
                            if delta >= LATE_REPLY_THRESHOLD_SECS {
                                late_replies_a += 1;
                            }
                            if delta_u > slowest_reply_a {
                                slowest_reply_a = delta_u;
                            }
                        }
                        PartnerRole::B => {
                            if delta >= LATE_REPLY_THRESHOLD_SECS {
                                late_replies_b += 1;
                            }
                            if delta_u > slowest_reply_b {
                                slowest_reply_b = delta_u;
                            }
                        }
                    }
                }
            }
            _ => {}
        }

        // Double-texting streaks (consecutive messages by same partner)
        if current_streak_role == Some(item.role) {
            current_run += 1;
        } else {
            if let Some(prev_r) = current_streak_role {
                record_run(prev_r, current_run, &mut max_dt_a, &mut max_dt_b, &mut bursts_a, &mut bursts_b);
            }
            current_streak_role = Some(item.role);
            current_run = 1;
        }

        // Laugh meter
        let (h, lm, ll, em) = count_laughs(&msg.text);
        let total_msg_laugh = h + lm + ll + em;
        if total_msg_laugh > 0 {
            laugh_haha += h;
            laugh_lmao += lm;
            laugh_lol += ll;
            laugh_emoji += em;
            match item.role {
                PartnerRole::A => laughs_a += total_msg_laugh,
                PartnerRole::B => laughs_b += total_msg_laugh,
            }
        }

        prev_role = Some(item.role);
        prev_ts = Some(msg.timestamp);
    }

    if let Some(last_r) = current_streak_role {
        record_run(
            last_r,
            current_run,
            &mut max_dt_a,
            &mut max_dt_b,
            &mut bursts_a,
            &mut bursts_b,
        );
    }

    let (longest_streak_days, longest_streak_range) = compute_longest_streak(&active_days);
    let (longest_ghost_streak_days, longest_ghost_streak_range) =
        compute_longest_ghost_streak(&active_days);
    let days_talked = active_days.len() as u64;
    let ghosted_days = (total_span_days.max(0) as u64).saturating_sub(days_talked);

    let (peak_date, (peak_total, peak_a, peak_b)) = day_counts
        .into_iter()
        .max_by_key(|(_, (total, _, _))| *total)
        .unwrap_or((date_start.date_naive(), (0, 0, 0)));

    let peak_day = PeakDayStat {
        date: peak_date.format("%b %d, %Y").to_string(),
        count: peak_total,
        partner_a_count: peak_a,
        partner_b_count: peak_b,
        sample_quote: day_best_quote.remove(&peak_date).map(|(_, q)| q),
    };

    #[cfg(feature = "server")]
    let word_comparisons: Vec<WordComparison> = tracked_words
        .par_iter()
        .map(|phrase| count_phrase(mapped, phrase))
        .collect();
    #[cfg(not(feature = "server"))]
    let word_comparisons: Vec<WordComparison> = tracked_words
        .iter()
        .map(|phrase| count_phrase(mapped, phrase))
        .collect();

    let total_messages = msg_a + msg_b;
    let total_words = words_a + words_b;

    let peak_hour = hour_totals
        .iter()
        .enumerate()
        .max_by_key(|(_, c)| *c)
        .map(|(h, _)| h as u8)
        .unwrap_or(21);

    let late_night_percent = if total_messages > 0 {
        ((late_night_count as f64 / total_messages as f64) * 1000.0).round() / 10.0
    } else {
        0.0
    };

    late_night_candidates.sort_by_key(|a| std::cmp::Reverse(a.0));
    let late_night_highlights: Vec<MessageSnippet> = late_night_candidates
        .into_iter()
        .take(3)
        .map(|(_, s)| s)
        .collect();

    let monthly_trend: Vec<MonthlyCount> = monthly_map
        .into_iter()
        .map(|(month, (a, b))| MonthlyCount {
            month,
            partner_a: a,
            partner_b: b,
        })
        .collect();

    let mut combined_emojis: HashMap<String, u64> = HashMap::new();
    for (k, v) in &emoji_a {
        *combined_emojis.entry(k.clone()).or_insert(0) += *v;
    }
    for (k, v) in &emoji_b {
        *combined_emojis.entry(k.clone()).or_insert(0) += *v;
    }
    let mut top_emojis: Vec<EmojiStat> = combined_emojis
        .into_iter()
        .map(|(emoji, count)| EmojiStat { emoji, count })
        .collect();
    top_emojis.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.emoji.cmp(&b.emoji)));
    top_emojis.truncate(8);

    CoreStatsOutput {
        date_start,
        date_end,
        total_messages,
        total_words,
        days_talked,
        ghosted_days,
        total_span_days,
        longest_streak_days,
        longest_streak_range,
        longest_ghost_streak_days,
        longest_ghost_streak_range,
        peak_day,
        partner_a: build_partner_stats(PartnerAccumulator {
            label: label_a,
            msg_count: msg_a,
            word_count: words_a,
            media_count: media_a,
            initiations: init_a,
            reply_secs: &mut reply_secs_a,
            late_replies_count: late_replies_a,
            slowest_reply_seconds: slowest_reply_a,
            max_double_text_streak: max_dt_a,
            double_text_bursts: bursts_a,
            reactions_given: react_given_a,
            reactions_received: react_recv_a,
            emoji_map: emoji_a,
        }),
        partner_b: build_partner_stats(PartnerAccumulator {
            label: label_b,
            msg_count: msg_b,
            word_count: words_b,
            media_count: media_b,
            initiations: init_b,
            reply_secs: &mut reply_secs_b,
            late_replies_count: late_replies_b,
            slowest_reply_seconds: slowest_reply_b,
            max_double_text_streak: max_dt_b,
            double_text_bursts: bursts_b,
            reactions_given: react_given_b,
            reactions_received: react_recv_b,
            emoji_map: emoji_b,
        }),
        top_emojis,
        word_comparisons,
        laugh_stats: LaughStats {
            total_laughs: laughs_a + laughs_b,
            partner_a_laughs: laughs_a,
            partner_b_laughs: laughs_b,
            breakdown: vec![
                LaughTypeStat { label: "haha / hehe".to_string(), count: laugh_haha },
                LaughTypeStat { label: "lmao / lmfaoo".to_string(), count: laugh_lmao },
                LaughTypeStat { label: "lol / rofl".to_string(), count: laugh_lol },
                LaughTypeStat { label: "😂 / 🤣 / 💀".to_string(), count: laugh_emoji },
            ],
        },
        hourly_heatmap: heatmap,
        peak_hour,
        late_night_percent,
        late_night_highlights,
        monthly_trend,
    }
}

pub fn count_phrase(mapped: &[MappedMessage<'_>], phrase: &str) -> WordComparison {
    let trimmed = phrase.trim();
    let matcher = PhraseMatcher::new(trimmed);

    #[cfg(feature = "server")]
    let (a_count, b_count) = mapped
        .par_iter()
        .map(|item| {
            let hits = matcher.count_in(&item.msg.text);
            match item.role {
                PartnerRole::A => (hits, 0u64),
                PartnerRole::B => (0u64, hits),
            }
        })
        .reduce(|| (0, 0), |acc, x| (acc.0 + x.0, acc.1 + x.1));

    #[cfg(not(feature = "server"))]
    let (a_count, b_count) = mapped.iter().fold((0u64, 0u64), |(acc_a, acc_b), item| {
        let hits = matcher.count_in(&item.msg.text);
        match item.role {
            PartnerRole::A => (acc_a + hits, acc_b),
            PartnerRole::B => (acc_a, acc_b + hits),
        }
    });

    WordComparison {
        phrase: trimmed.to_string(),
        partner_a_count: a_count,
        partner_b_count: b_count,
        total: a_count + b_count,
    }
}

struct PhraseMatcher {
    exact_re: Option<Regex>,
    family_re: Option<Regex>,
    query_tokens_squashed: Vec<Vec<String>>,
}

const PHRASE_FAMILIES: &[&[&str]] = &[
    &[
        "love you", "love u", "luv you", "luv u", "lob you", "lob u", "lub you", "lub u",
        "lov you", "lov u", "lobe you", "lobe u", "love ya", "luv ya", "lob ya", "lub ya",
        "ily", "ilysm", "i love u", "i luv you", "i luv u", "i lob you", "i lob u", "lvy",
        "love youu", "luv uuu", "lob uuu",
    ],
    &[
        "sorry", "sry", "srry", "soz", "sowi", "sowwy", "swry", "sori", "my bad",
        "apologies", "apologize", "forgive me",
    ],
    &[
        "miss you", "miss u", "mis you", "mis u", "miss ya", "ms u", "imy", "imysm",
        "missing you", "missing u", "missin u", "missin you",
    ],
    &[
        "goodnight", "good night", "gn", "gnight", "gnyt", "nighty", "nite", "sweet dreams",
    ],
    &[
        "goodmorning", "good morning", "gm", "mornin", "morning",
    ],
    &[
        "hungry", "hangry", "starving", "famished", "craving",
    ],
    &[
        "omw", "on my way", "otw", "on the way", "omw rn",
    ],
    &[
        "baby", "babe", "bby", "bae", "bb", "babes", "beb", "babi",
    ],
    &[
        "please", "pls", "plz", "plss", "plez",
    ],
];

impl PhraseMatcher {
    fn new(raw_phrase: &str) -> Self {
        let normalized_q = normalize_basic(raw_phrase);
        let squashed_q = collapse_repeats(&normalized_q);

        let exact_re = if !raw_phrase.is_empty() {
            Regex::new(&format!(r"(?i)\b{}\b", regex::escape(raw_phrase))).ok()
        } else {
            None
        };

        // Check if query belongs to a known couple phrase/slang family
        let mut family_variants: Vec<String> = Vec::new();
        for group in PHRASE_FAMILIES {
            let matches_group = group.iter().any(|&v| {
                let nv = normalize_basic(v);
                nv == normalized_q || collapse_repeats(&nv) == squashed_q
            });
            if matches_group {
                for &v in *group {
                    family_variants.push(collapse_repeats(&normalize_basic(v)));
                }
            }
        }
        family_variants.sort_by_key(|v| std::cmp::Reverse(v.len()));
        family_variants.dedup();

        let family_re = if !family_variants.is_empty() {
            let alternations: Vec<String> = family_variants
                .iter()
                .map(|v| regex::escape(v))
                .collect();
            Regex::new(&format!(r"(?i)\b(?:{})\b", alternations.join("|"))).ok()
        } else {
            None
        };

        let query_tokens_squashed: Vec<Vec<String>> = squashed_q
            .split_whitespace()
            .map(expand_token_variants)
            .collect();

        Self {
            exact_re,
            family_re,
            query_tokens_squashed,
        }
    }

    fn count_in(&self, text: &str) -> u64 {
        if text.trim().is_empty() {
            return 0;
        }

        // 1. Run family matcher on stretched-collapsed text so "luuuuv youuuu" & "lob u" both hit
        let squashed_text = collapse_repeats(&normalize_basic(text));
        if let Some(ref fre) = self.family_re {
            let count = fre.find_iter(&squashed_text).count() as u64;
            if count > 0 {
                return count;
            }
        }

        // 2. Token-level sliding window over squashed words (handles custom phrases & 1-typo variations)
        if !self.query_tokens_squashed.is_empty() {
            let msg_tokens: Vec<String> = squashed_text
                .split_whitespace()
                .map(|t| t.trim_matches(|c: char| !c.is_alphanumeric()).to_string())
                .filter(|t| !t.is_empty())
                .collect();

            let win_len = self.query_tokens_squashed.len();
            if msg_tokens.len() >= win_len {
                let mut hits = 0u64;
                let mut i = 0usize;
                while i + win_len <= msg_tokens.len() {
                    let matched = (0..win_len).all(|offset| {
                        let candidate = &msg_tokens[i + offset];
                        let accepted = &self.query_tokens_squashed[offset];
                        accepted.iter().any(|target| {
                            candidate == target
                                || (target.len() >= 4
                                    && candidate.len() >= 4
                                    && edit_distance_le_1(candidate, target))
                        })
                    });
                    if matched {
                        hits += 1;
                        i += win_len;
                    } else {
                        i += 1;
                    }
                }
                if hits > 0 {
                    return hits;
                }
            }
        }

        // 3. Fallback exact regex on raw text (for emojis / punctuation phrases)
        if let Some(ref ere) = self.exact_re {
            return ere.find_iter(text).count() as u64;
        }
        0
    }
}

fn normalize_basic(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c.is_whitespace() {
                c
            } else {
                ' '
            }
        })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Collapses consecutive duplicate letters ("loooove" -> "love", "soooorry" -> "sory")
/// so stretched/expressive texting matches cleanly.
fn collapse_repeats(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut prev: Option<char> = None;
    for c in s.chars() {
        if c == ' ' {
            out.push(' ');
            prev = Some(' ');
        } else if Some(c) != prev {
            out.push(c);
            prev = Some(c);
        }
    }
    out
}

fn expand_token_variants(tok: &str) -> Vec<String> {
    let mut out = vec![tok.to_string()];
    match tok {
        "love" | "luv" | "lob" | "lub" | "lov" => {
            out.extend(["love", "luv", "lob", "lub", "lov"].map(str::to_string));
        }
        "you" | "u" | "ya" | "yu" => {
            out.extend(["you", "u", "ya", "yu"].map(str::to_string));
        }
        "are" | "r" => out.extend(["are", "r"].map(str::to_string)),
        "for" | "4" => out.extend(["for", "4"].map(str::to_string)),
        "to" | "2" => out.extend(["to", "2"].map(str::to_string)),
        "please" | "pls" | "plz" => out.extend(["please", "pls", "plz"].map(str::to_string)),
        "thanks" | "thx" | "ty" => out.extend(["thanks", "thx", "ty"].map(str::to_string)),
        "sorry" | "sory" | "sry" => out.extend(["sorry", "sory", "sry"].map(str::to_string)),
        _ => {}
    }
    out.sort();
    out.dedup();
    out
}

fn edit_distance_le_1(a: &str, b: &str) -> bool {
    if a == b {
        return true;
    }
    let ab: Vec<char> = a.chars().collect();
    let bb: Vec<char> = b.chars().collect();
    let len_diff = ab.len().abs_diff(bb.len());
    if len_diff > 1 {
        return false;
    }
    if ab.len() == bb.len() {
        let diffs = ab.iter().zip(bb.iter()).filter(|(x, y)| x != y).count();
        return diffs <= 1;
    }
    let (short, long) = if ab.len() < bb.len() { (&ab, &bb) } else { (&bb, &ab) };
    let mut si = 0usize;
    let mut li = 0usize;
    let mut skipped = false;
    while si < short.len() && li < long.len() {
        if short[si] == long[li] {
            si += 1;
            li += 1;
        } else if skipped {
            return false;
        } else {
            skipped = true;
            li += 1;
        }
    }
    true
}

struct PartnerAccumulator<'a> {
    label: &'a str,
    msg_count: u64,
    word_count: u64,
    media_count: u64,
    initiations: u64,
    reply_secs: &'a mut [i64],
    late_replies_count: u64,
    slowest_reply_seconds: u64,
    max_double_text_streak: u64,
    double_text_bursts: u64,
    reactions_given: u64,
    reactions_received: u64,
    emoji_map: HashMap<String, u64>,
}

fn build_partner_stats(acc: PartnerAccumulator<'_>) -> PartnerStats {
    let avg_words = if acc.msg_count > 0 {
        ((acc.word_count as f64 / acc.msg_count as f64) * 10.0).round() / 10.0
    } else {
        0.0
    };

    let avg_reply_seconds = if acc.reply_secs.is_empty() {
        0
    } else {
        (acc.reply_secs.iter().sum::<i64>() / acc.reply_secs.len() as i64).max(0) as u64
    };

    let median_reply_seconds = if acc.reply_secs.is_empty() {
        0
    } else {
        acc.reply_secs.sort_unstable();
        acc.reply_secs[acc.reply_secs.len() / 2].max(0) as u64
    };

    let mut emojis: Vec<EmojiStat> = acc
        .emoji_map
        .into_iter()
        .map(|(emoji, count)| EmojiStat { emoji, count })
        .collect();
    emojis.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.emoji.cmp(&b.emoji)));
    emojis.truncate(5);

    PartnerStats {
        label: acc.label.to_string(),
        message_count: acc.msg_count,
        word_count: acc.word_count,
        avg_words_per_message: avg_words,
        media_count: acc.media_count,
        initiations: acc.initiations,
        avg_reply_seconds,
        median_reply_seconds,
        late_replies_count: acc.late_replies_count,
        slowest_reply_seconds: acc.slowest_reply_seconds,
        max_double_text_streak: acc.max_double_text_streak,
        double_text_bursts: acc.double_text_bursts,
        reactions_given: acc.reactions_given,
        reactions_received: acc.reactions_received,
        top_emojis: emojis,
    }
}

fn record_run(
    role: PartnerRole,
    run: u64,
    max_a: &mut u64,
    max_b: &mut u64,
    bursts_a: &mut u64,
    bursts_b: &mut u64,
) {
    if run >= 2 {
        match role {
            PartnerRole::A => {
                *bursts_a += 1;
                if run > *max_a {
                    *max_a = run;
                }
            }
            PartnerRole::B => {
                *bursts_b += 1;
                if run > *max_b {
                    *max_b = run;
                }
            }
        }
    }
}

fn compute_longest_streak(days: &BTreeSet<NaiveDate>) -> (u64, String) {
    if days.is_empty() {
        return (0, "—".to_string());
    }

    let mut best_len = 0u64;
    let mut best_start = *days.iter().next().unwrap();
    let mut best_end = best_start;

    let mut cur_len = 0u64;
    let mut cur_start = best_start;
    let mut prev: Option<NaiveDate> = None;

    for &d in days {
        if let Some(p) = prev {
            if d == p + Duration::days(1) {
                cur_len += 1;
            } else {
                if cur_len > best_len {
                    best_len = cur_len;
                    best_start = cur_start;
                    best_end = p;
                }
                cur_len = 1;
                cur_start = d;
            }
        } else {
            cur_len = 1;
            cur_start = d;
        }
        prev = Some(d);
    }

    if let Some(last) = prev
        && cur_len > best_len
    {
        best_len = cur_len;
        best_start = cur_start;
        best_end = last;
    }

    let range = format!(
        "{} – {}",
        best_start.format("%b %d"),
        best_end.format("%b %d, %Y")
    );
    (best_len, range)
}

fn compute_longest_ghost_streak(days: &BTreeSet<NaiveDate>) -> (u64, String) {
    let mut prev: Option<NaiveDate> = None;
    let mut best_gap = 0u64;
    let mut best_start: Option<NaiveDate> = None;
    let mut best_end: Option<NaiveDate> = None;

    for &d in days {
        if let Some(p) = prev {
            let gap = (d - p).num_days().saturating_sub(1);
            if gap > 0 && (gap as u64) > best_gap {
                best_gap = gap as u64;
                best_start = Some(p + Duration::days(1));
                best_end = Some(d - Duration::days(1));
            }
        }
        prev = Some(d);
    }

    match (best_start, best_end) {
        (Some(start), Some(end)) if best_gap > 0 => {
            let range = if start == end {
                start.format("%b %d, %Y").to_string()
            } else {
                format!("{} – {}", start.format("%b %d"), end.format("%b %d, %Y"))
            };
            (best_gap, range)
        }
        _ => (0, "0 days — inseparable".to_string()),
    }
}

pub fn count_words(text: &str) -> usize {
    text.split_whitespace().count()
}

fn collect_emojis(text: &str, counts: &mut HashMap<String, u64>) {
    for g in text.graphemes(true) {
        if is_emoji_grapheme(g) {
            *counts.entry(g.to_string()).or_insert(0) += 1;
        }
    }
}

fn is_emoji_grapheme(g: &str) -> bool {
    g.chars().any(|c| {
        let cp = c as u32;
        (0x1F300..=0x1FAFF).contains(&cp)
            || (0x2600..=0x27BF).contains(&cp)
            || (0x2300..=0x23FF).contains(&cp)
    })
}

fn count_laughs(text: &str) -> (u64, u64, u64, u64) {
    let lower = text.to_lowercase();
    let mut haha = 0u64;
    let mut lmao = 0u64;
    let mut lol = 0u64;

    for token in lower.split_whitespace() {
        let clean = token.trim_matches(|c: char| !c.is_alphanumeric());
        if clean.starts_with("haha") || clean.starts_with("hehe") || clean == "bahaha" {
            haha += 1;
        } else if clean.starts_with("lmao") || clean.starts_with("lmfao") {
            lmao += 1;
        } else if clean == "lol" || clean == "loll" || clean == "rofl" {
            lol += 1;
        }
    }

    let emoji_laughs = text
        .graphemes(true)
        .filter(|g| matches!(*g, "😂" | "🤣" | "💀" | "😹" | "😭"))
        .count() as u64;

    (haha, lmao, lol, emoji_laughs)
}
