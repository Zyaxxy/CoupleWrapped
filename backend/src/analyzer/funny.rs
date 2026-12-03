use crate::analyzer::stats::count_words;
use crate::analyzer::{MappedMessage, PartnerRole};
use crate::models::{
    ChaoticMinuteMoment, FunnyMoments, MessageSnippet, MonologueMoment, ReactedMoment,
    ReplySpeedMoment, SilenceMoment,
};

pub fn extract_funny_moments(
    mapped: &[MappedMessage<'_>],
    label_a: &str,
    label_b: &str,
) -> FunnyMoments {
    let sender_name = |role: PartnerRole| -> String {
        match role {
            PartnerRole::A => label_a.to_string(),
            PartnerRole::B => label_b.to_string(),
        }
    };

    // 1. Longest Unhinged Monologue (ignore pure URL walls)
    let longest_monologue = mapped
        .iter()
        .filter(|m| !m.msg.text.trim().is_empty() && !m.msg.text.starts_with("http"))
        .max_by_key(|m| count_words(&m.msg.text))
        .filter(|m| count_words(&m.msg.text) >= 15)
        .map(|m| {
            let wc = count_words(&m.msg.text);
            let preview = truncate_chars(&m.msg.text, 220);
            MonologueMoment {
                sender: sender_name(m.role),
                word_count: wc,
                char_count: m.msg.text.chars().count(),
                preview,
                timestamp: m.msg.timestamp,
            }
        });

    // 2. Most Chaotic Minute (sliding 60-second window)
    let mut best_start_idx = 0usize;
    let mut best_end_idx = 0usize;
    let mut best_count = 0usize;
    let mut left = 0usize;

    for right in 0..mapped.len() {
        while (mapped[right].msg.timestamp - mapped[left].msg.timestamp).num_seconds() > 60 {
            left += 1;
        }
        let window_len = right - left + 1;
        if window_len > best_count {
            best_count = window_len;
            best_start_idx = left;
            best_end_idx = right;
        }
    }

    let most_chaotic_minute = if best_count >= 4 {
        let slice = &mapped[best_start_idx..=best_end_idx];
        let messages = slice
            .iter()
            .filter(|m| !m.msg.text.trim().is_empty())
            .take(6)
            .map(|m| MessageSnippet {
                sender: sender_name(m.role),
                text: truncate_chars(&m.msg.text, 120),
                timestamp: m.msg.timestamp,
                platform: m.msg.platform,
            })
            .collect();
        Some(ChaoticMinuteMoment {
            window_start: slice[0].msg.timestamp,
            message_count: best_count,
            messages,
        })
    } else {
        None
    };

    // 3. Fastest Reply, Slowest Reply & Longest Silence Gap
    const MAX_REPLY_WINDOW_SECS: i64 = 12 * 3600;
    let mut fastest: Option<(i64, usize)> = None;
    let mut slowest: Option<(i64, usize)> = None;
    let mut longest_gap: Option<(i64, usize)> = None;

    for i in 1..mapped.len() {
        let prev = &mapped[i - 1];
        let curr = &mapped[i];
        let secs = (curr.msg.timestamp - prev.msg.timestamp).num_seconds().max(0);

        if prev.role != curr.role
            && !prev.msg.text.trim().is_empty()
            && !curr.msg.text.trim().is_empty()
            && secs >= 1
        {
            if fastest.is_none_or(|(best_s, _)| secs < best_s) {
                fastest = Some((secs, i));
            }
            if secs <= MAX_REPLY_WINDOW_SECS && slowest.is_none_or(|(worst_s, _)| secs > worst_s) {
                slowest = Some((secs, i));
            }
        }

        if secs >= 3600
            && !curr.msg.text.trim().is_empty()
            && longest_gap.is_none_or(|(best_g, _)| secs > best_g)
        {
            longest_gap = Some((secs, i));
        }
    }

    let make_reply_moment = |secs: i64, idx: usize| -> ReplySpeedMoment {
        let prev = &mapped[idx - 1];
        let curr = &mapped[idx];
        ReplySpeedMoment {
            responder: sender_name(curr.role),
            seconds: secs,
            prompt: MessageSnippet {
                sender: sender_name(prev.role),
                text: truncate_chars(&prev.msg.text, 120),
                timestamp: prev.msg.timestamp,
                platform: prev.msg.platform,
            },
            reply: MessageSnippet {
                sender: sender_name(curr.role),
                text: truncate_chars(&curr.msg.text, 120),
                timestamp: curr.msg.timestamp,
                platform: curr.msg.platform,
            },
        }
    };

    let fastest_reply = fastest.map(|(secs, idx)| make_reply_moment(secs, idx));
    let slowest_reply = slowest.map(|(secs, idx)| make_reply_moment(secs, idx));

    let longest_silence = longest_gap.map(|(secs, idx)| {
        let curr = &mapped[idx];
        SilenceMoment {
            gap_hours: (secs / 3600).max(1),
            breaker: sender_name(curr.role),
            comeback_message: MessageSnippet {
                sender: sender_name(curr.role),
                text: truncate_chars(&curr.msg.text, 140),
                timestamp: curr.msg.timestamp,
                platform: curr.msg.platform,
            },
        }
    });

    // 4. Most Reacted Message (Instagram & iMessage tapbacks)
    let most_reacted_message = mapped
        .iter()
        .filter(|m| !m.msg.reactions.is_empty() && !m.msg.text.trim().is_empty())
        .max_by_key(|m| m.msg.reactions.len())
        .map(|m| ReactedMoment {
            message: MessageSnippet {
                sender: sender_name(m.role),
                text: truncate_chars(&m.msg.text, 160),
                timestamp: m.msg.timestamp,
                platform: m.msg.platform,
            },
            reaction_count: m.msg.reactions.len(),
            emojis: m.msg.reactions.iter().map(|r| r.emoji.clone()).collect(),
        });

    FunnyMoments {
        longest_monologue,
        most_chaotic_minute,
        fastest_reply,
        slowest_reply,
        longest_silence,
        most_reacted_message,
    }
}

fn truncate_chars(text: &str, max_chars: usize) -> String {
    let mut out: String = text.chars().take(max_chars).collect();
    if text.chars().count() > max_chars {
        out.push('…');
    }
    out
}
