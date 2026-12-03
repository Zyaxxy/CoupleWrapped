use std::collections::BTreeSet;

use chrono::Datelike;

use crate::models::{
    AnalyzeRequest, Platform, ThreadData, UnifiedMessage, WordComparison, WrappedReport,
};

pub mod archetype;
pub mod funny;
pub mod stats;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PartnerRole {
    A,
    B,
}

#[derive(Debug, Clone)]
pub struct MappedMessage<'a> {
    pub role: PartnerRole,
    pub msg: &'a UnifiedMessage,
}

/// Resolves selected threads, filters by year, maps aliases to Partner A / Partner B,
/// and computes the complete `WrappedReport`.
pub fn generate_wrapped_report(
    threads: &[ThreadData],
    req: &AnalyzeRequest,
) -> Result<WrappedReport, String> {
    let selected: Vec<&ThreadData> = if req.thread_ids.is_empty() {
        threads.iter().take(1).collect()
    } else {
        threads
            .iter()
            .filter(|t| req.thread_ids.contains(&t.id))
            .collect()
    };

    if selected.is_empty() {
        return Err("No matching conversation threads were selected.".to_string());
    }

    let mut platforms_set = BTreeSet::new();
    let mut combined: Vec<&UnifiedMessage> = Vec::new();
    for t in &selected {
        platforms_set.insert(t.platform);
        for m in &t.messages {
            if let Some(year) = req.year_filter
                && m.timestamp.year() != year
            {
                continue;
            }
            combined.push(m);
        }
    }

    combined.sort_by_key(|m| m.timestamp);

    let mapped: Vec<MappedMessage<'_>> = combined
        .into_iter()
        .filter_map(|m| {
            let role = resolve_role(&m.sender, &req.partner_a_aliases, &req.partner_b_aliases)?;
            Some(MappedMessage { role, msg: m })
        })
        .collect();

    if mapped.is_empty() {
        return Err("No messages matched the selected partners and year filter.".to_string());
    }

    let platforms: Vec<Platform> = platforms_set.into_iter().collect();
    let year_label = req
        .year_filter
        .map(|y| y.to_string())
        .unwrap_or_else(|| "All Time".to_string());

    let tracked = if req.tracked_words.is_empty() {
        vec![
            "sorry".to_string(),
            "love you".to_string(),
            "miss you".to_string(),
            "hungry".to_string(),
            "omw".to_string(),
            "goodnight".to_string(),
        ]
    } else {
        req.tracked_words.clone()
    };

    let computed = stats::compute_core_stats(
        &mapped,
        &req.partner_a_label,
        &req.partner_b_label,
        &tracked,
    );
    let funny_moments = funny::extract_funny_moments(
        &mapped,
        &req.partner_a_label,
        &req.partner_b_label,
    );
    let archetype = archetype::classify_couple(
        &computed.partner_a,
        &computed.partner_b,
        &computed.word_comparisons,
        &computed.laugh_stats,
        computed.late_night_percent,
    );

    Ok(WrappedReport {
        partner_a_label: req.partner_a_label.clone(),
        partner_b_label: req.partner_b_label.clone(),
        platforms,
        date_start: computed.date_start,
        date_end: computed.date_end,
        year_label,
        total_messages: computed.total_messages,
        total_words: computed.total_words,
        days_talked: computed.days_talked,
        ghosted_days: computed.ghosted_days,
        total_span_days: computed.total_span_days,
        longest_streak_days: computed.longest_streak_days,
        longest_streak_range: computed.longest_streak_range,
        longest_ghost_streak_days: computed.longest_ghost_streak_days,
        longest_ghost_streak_range: computed.longest_ghost_streak_range,
        peak_day: computed.peak_day,
        partner_a: computed.partner_a,
        partner_b: computed.partner_b,
        top_emojis: computed.top_emojis,
        word_comparisons: computed.word_comparisons,
        laugh_stats: computed.laugh_stats,
        hourly_heatmap: computed.hourly_heatmap,
        peak_hour: computed.peak_hour,
        late_night_percent: computed.late_night_percent,
        late_night_highlights: computed.late_night_highlights,
        funny_moments,
        monthly_trend: computed.monthly_trend,
        archetype,
    })
}

/// Evaluates a single live word/phrase query against the filtered conversation.
pub fn check_single_phrase(
    threads: &[ThreadData],
    thread_ids: &[String],
    partner_a_aliases: &[String],
    partner_b_aliases: &[String],
    year_filter: Option<i32>,
    phrase: &str,
) -> Result<WordComparison, String> {
    let trimmed = phrase.trim();
    if trimmed.is_empty() {
        return Err("Please enter a word or phrase to check.".to_string());
    }

    let selected: Vec<&ThreadData> = if thread_ids.is_empty() {
        threads.iter().take(1).collect()
    } else {
        threads
            .iter()
            .filter(|t| thread_ids.contains(&t.id))
            .collect()
    };

    let mut mapped: Vec<MappedMessage<'_>> = Vec::new();
    for t in selected {
        for m in &t.messages {
            if let Some(y) = year_filter
                && m.timestamp.year() != y
            {
                continue;
            }
            if let Some(role) = resolve_role(&m.sender, partner_a_aliases, partner_b_aliases) {
                mapped.push(MappedMessage { role, msg: m });
            }
        }
    }

    Ok(stats::count_phrase(&mapped, trimmed))
}

fn resolve_role(
    sender: &str,
    a_aliases: &[String],
    b_aliases: &[String],
) -> Option<PartnerRole> {
    let s = sender.trim();
    if a_aliases.iter().any(|a| a.eq_ignore_ascii_case(s)) {
        return Some(PartnerRole::A);
    }
    if b_aliases.iter().any(|b| b.eq_ignore_ascii_case(s)) {
        return Some(PartnerRole::B);
    }
    None
}
