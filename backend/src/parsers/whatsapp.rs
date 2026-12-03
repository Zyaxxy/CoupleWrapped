use std::sync::OnceLock;

use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime, Utc};
use regex::Regex;

use crate::models::{Platform, ThreadData, UnifiedMessage};
use crate::parsers::finalize_thread;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum DateOrder {
    Dmy,
    Mdy,
}

struct RawLineMatch {
    d1: u32,
    d2: u32,
    year: i32,
    time_str: String,
    rest: String,
}

fn header_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        // Supports both:
        // - iOS:     [25/10/2025, 14:30:22] Alex: Hello
        // - iOS 12h: [10/25/25, 2:30:22 PM] Alex: Hello
        // - Android: 25/10/2025, 14:30 - Alex: Hello
        // - Dot fmt: 25.10.2025, 14:30 - Alex: Hello
        Regex::new(
            r"^(?:\[(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp][Mm])?)\]\s*|(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp][Mm])?)\s*[-–]\s*)(.+)$",
        )
        .expect("valid WhatsApp regex")
    })
}

pub fn parse_whatsapp_text(raw: &str, filename: &str, thread_id: &str) -> Option<ThreadData> {
    let re = header_regex();

    // First pass: collect raw headers to infer DMY vs MDY unambiguously
    let mut parsed_lines: Vec<Option<RawLineMatch>> = Vec::new();
    let mut d1_gt_12 = false;
    let mut d2_gt_12 = false;
    let mut header_hits = 0usize;

    let lines: Vec<String> = raw
        .lines()
        .map(|l| {
            l.trim_start_matches('\u{feff}')
                .replace(['\u{200e}', '\u{200f}', '\u{202a}', '\u{202c}'], "")
                .replace(['\u{202f}', '\u{00a0}'], " ")
        })
        .collect();

    for line in &lines {
        let trimmed = line.trim();
        if let Some(caps) = re.captures(trimmed) {
            let (d1_s, d2_s, y_s, time_s, rest_s) = if caps.get(1).is_some() {
                (
                    caps.get(1)?.as_str(),
                    caps.get(2)?.as_str(),
                    caps.get(3)?.as_str(),
                    caps.get(4)?.as_str(),
                    caps.get(9)?.as_str(),
                )
            } else {
                (
                    caps.get(5)?.as_str(),
                    caps.get(6)?.as_str(),
                    caps.get(7)?.as_str(),
                    caps.get(8)?.as_str(),
                    caps.get(9)?.as_str(),
                )
            };

            let d1: u32 = d1_s.parse().ok()?;
            let d2: u32 = d2_s.parse().ok()?;
            let mut year: i32 = y_s.parse().ok()?;
            if year < 100 {
                year += 2000;
            }
            if d1 > 12 {
                d1_gt_12 = true;
            }
            if d2 > 12 {
                d2_gt_12 = true;
            }
            header_hits += 1;
            parsed_lines.push(Some(RawLineMatch {
                d1,
                d2,
                year,
                time_str: time_s.trim().to_string(),
                rest: rest_s.to_string(),
            }));
        } else {
            parsed_lines.push(None);
        }
    }

    if header_hits == 0 {
        return None;
    }

    let order = if d2_gt_12 && !d1_gt_12 {
        DateOrder::Mdy
    } else {
        DateOrder::Dmy
    };

    let mut messages: Vec<UnifiedMessage> = Vec::new();
    let mut current: Option<UnifiedMessage> = None;

    for (idx, line) in lines.iter().enumerate() {
        if let Some(m) = &parsed_lines[idx] {
            if let Some(prev) = current.take() {
                messages.push(prev);
            }

            let Some(timestamp) = build_timestamp(m.d1, m.d2, m.year, &m.time_str, order) else {
                continue;
            };

            // Separate "Sender: message" from system notifications
            if let Some((sender, body)) = split_sender_and_body(&m.rest) {
                if is_system_message(body) {
                    continue;
                }
                let is_media = is_media_placeholder(body);
                current = Some(UnifiedMessage {
                    timestamp,
                    sender: sender.trim().to_string(),
                    text: if is_media {
                        String::new()
                    } else {
                        body.trim().to_string()
                    },
                    is_media,
                    platform: Platform::Whatsapp,
                    reactions: Vec::new(),
                });
            }
        } else if let Some(msg) = current.as_mut() {
            let trimmed = line.trim_end();
            if !trimmed.is_empty() && !msg.is_media {
                if !msg.text.is_empty() {
                    msg.text.push('\n');
                }
                msg.text.push_str(trimmed);
            }
        }
    }

    if let Some(last) = current.take() {
        messages.push(last);
    }

    let title = filename
        .strip_suffix(".txt")
        .unwrap_or(filename)
        .replace("WhatsApp Chat with ", "")
        .replace("_chat", "WhatsApp Chat");

    finalize_thread(thread_id.to_string(), title, Platform::Whatsapp, messages)
}

fn split_sender_and_body(rest: &str) -> Option<(&str, &str)> {
    let colon_idx = rest.find(": ")?;
    let sender = &rest[..colon_idx];
    let body = &rest[colon_idx + 2..];
    if sender.is_empty() || sender.len() > 80 {
        return None;
    }
    Some((sender, body))
}

fn build_timestamp(
    d1: u32,
    d2: u32,
    year: i32,
    time_str: &str,
    order: DateOrder,
) -> Option<DateTime<Utc>> {
    let (day, month) = match order {
        DateOrder::Dmy => (d1, d2),
        DateOrder::Mdy => (d2, d1),
    };
    let date = NaiveDate::from_ymd_opt(year, month, day)
        .or_else(|| NaiveDate::from_ymd_opt(year, day, month))?;
    let normalized_time = time_str.to_uppercase();
    let time = NaiveTime::parse_from_str(&normalized_time, "%H:%M:%S")
        .or_else(|_| NaiveTime::parse_from_str(&normalized_time, "%H:%M"))
        .or_else(|_| NaiveTime::parse_from_str(&normalized_time, "%I:%M:%S %p"))
        .or_else(|_| NaiveTime::parse_from_str(&normalized_time, "%I:%M %p"))
        .or_else(|_| NaiveTime::parse_from_str(&normalized_time, "%I:%M:%S%p"))
        .or_else(|_| NaiveTime::parse_from_str(&normalized_time, "%I:%M%p"))
        .ok()?;
    let naive = NaiveDateTime::new(date, time);
    Some(DateTime::from_naive_utc_and_offset(naive, Utc))
}

fn is_media_placeholder(body: &str) -> bool {
    let lower = body.trim().to_lowercase();
    lower == "<media omitted>"
        || lower == "image omitted"
        || lower == "video omitted"
        || lower == "audio omitted"
        || lower == "sticker omitted"
        || lower == "gif omitted"
        || lower == "document omitted"
        || lower.ends_with("image omitted")
        || lower.ends_with("video omitted")
        || lower.ends_with("audio omitted")
        || lower.ends_with("sticker omitted")
        || lower == "<attached: >"
        || lower.contains("(file attached)")
}

fn is_system_message(body: &str) -> bool {
    let lower = body.trim().to_lowercase();
    lower.contains("messages and calls are end-to-end encrypted")
        || lower == "this message was deleted"
        || lower == "you deleted this message"
        || lower == "null"
}
