use crate::models::{CoupleArchetype, LaughStats, PartnerStats, WordComparison};

pub fn classify_couple(
    a: &PartnerStats,
    b: &PartnerStats,
    words: &[WordComparison],
    laughs: &LaughStats,
    late_night_percent: f64,
) -> CoupleArchetype {
    let total_msgs = (a.message_count + b.message_count).max(1);
    let sorry_count = words
        .iter()
        .find(|w| w.phrase.eq_ignore_ascii_case("sorry"))
        .map(|w| w.total)
        .unwrap_or(0);
    let love_count = words
        .iter()
        .find(|w| w.phrase.to_lowercase().contains("love"))
        .map(|w| w.total)
        .unwrap_or(0);
    let total_bursts = a.double_text_bursts + b.double_text_bursts;
    let avg_median_reply = (a.median_reply_seconds + b.median_reply_seconds) / 2;

    if late_night_percent >= 22.0 {
        CoupleArchetype {
            title: "The 3 AM Yap Squad".to_string(),
            badge: "NOCTURNAL ROMANTICS".to_string(),
            tagline: "Sleep is optional when the lore is good.".to_string(),
            description: format!(
                "{:.1}% of your texts dropped between midnight and 4 AM. Most people are asleep; you two are writing novels.",
                late_night_percent
            ),
            traits: vec![
                "Late-Night Philosophers".to_string(),
                "Chaos-Hour Regulars".to_string(),
                "Zero Sleep Discipline".to_string(),
            ],
        }
    } else if total_bursts * 5 > total_msgs || a.max_double_text_streak >= 8 || b.max_double_text_streak >= 8 {
        let champ = if a.double_text_bursts >= b.double_text_bursts {
            &a.label
        } else {
            &b.label
        };
        CoupleArchetype {
            title: "Double-Text Royalty".to_string(),
            badge: "ONE THOUGHT = FIVE MESSAGES".to_string(),
            tagline: "Why send a paragraph when seven rapid-fire texts hit harder?".to_string(),
            description: format!(
                "{} led the charge with unhinged rapid-fire bursts, stacking up to {} consecutive texts without waiting.",
                champ,
                a.max_double_text_streak.max(b.max_double_text_streak)
            ),
            traits: vec![
                "Stream-of-Consciousness".to_string(),
                "Notification Flooders".to_string(),
                "Zero Filter".to_string(),
            ],
        }
    } else if sorry_count * 35 >= total_msgs {
        CoupleArchetype {
            title: "The Apology Tennis Pros".to_string(),
            badge: "POLITE CHAOS".to_string(),
            tagline: "Saying 'sorry' for literally just existing in the chat.".to_string(),
            description: format!(
                "You two dropped 'sorry' {} times this year—mostly for replying 4 minutes late or eating the last snack.",
                sorry_count
            ),
            traits: vec![
                "Hyper-Considerate".to_string(),
                "Over-Apologizers".to_string(),
                "Soft Hearts".to_string(),
            ],
        }
    } else if avg_median_reply > 0 && avg_median_reply <= 90 {
        CoupleArchetype {
            title: "Instant-Reply Soulmates".to_string(),
            badge: "PINNED AT THE TOP".to_string(),
            tagline: "Typing indicators permanently glued to your screens.".to_string(),
            description: format!(
                "With a median reply speed around {} seconds, neither of you even knows what 'left on read' means.",
                avg_median_reply
            ),
            traits: vec![
                "Chronically Online Together".to_string(),
                "Zero Read-Receipt Drama".to_string(),
                "Always Pinned".to_string(),
            ],
        }
    } else if laughs.total_laughs * 6 >= total_msgs {
        CoupleArchetype {
            title: "Certified Comedy Duo".to_string(),
            badge: "PURE SEROTONIN".to_string(),
            tagline: "Nobody else gets your inside jokes, and that's the whole point.".to_string(),
            description: format!(
                "{} laughs logged across the chat. Whether it's 'lmao' or 😂, this thread is basically a comedy special.",
                laughs.total_laughs
            ),
            traits: vec![
                "Inside-Joke Vault".to_string(),
                "Meme Suppliers".to_string(),
                "Unhinged Humor".to_string(),
            ],
        }
    } else if love_count * 40 >= total_msgs {
        CoupleArchetype {
            title: "The Hopeless Romantics".to_string(),
            badge: "MAIN CHARACTER ENERGY".to_string(),
            tagline: "Soft, sappy, and unapologetically obsessed.".to_string(),
            description: format!(
                "You exchanged 'love' {} times alongside {} total messages. Honestly, it's disgustingly cute.",
                love_count, total_msgs
            ),
            traits: vec![
                "Affection Overload".to_string(),
                "Goodnight Texters".to_string(),
                "Golden Retriever Energy".to_string(),
            ],
        }
    } else {
        CoupleArchetype {
            title: "Ride-or-Die Besties".to_string(),
            badge: "BALANCED & LOCKED IN".to_string(),
            tagline: "Steady chaos, daily check-ins, and unmatched chemistry.".to_string(),
            description: format!(
                "Across {} messages, you two kept the rhythm effortless—equal parts memes, errands, and 2 AM debriefs.",
                total_msgs
            ),
            traits: vec![
                "Daily Streak Keepers".to_string(),
                "Balanced Energy".to_string(),
                "Effortless Chemistry".to_string(),
            ],
        }
    }
}
