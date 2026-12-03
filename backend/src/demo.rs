use chrono::{Duration, TimeZone, Utc};

use crate::analyzer::generate_wrapped_report;
use crate::models::{
    AnalyzeRequest, DemoBundle, InspectResponse, Platform, Reaction, ThreadData, UnifiedMessage,
};
use crate::parsers::summarize_thread;

pub fn build_demo_thread() -> ThreadData {
    let start = Utc.with_ymd_and_hms(2026, 1, 3, 19, 15, 0).unwrap();
    let mut messages: Vec<UnifiedMessage> = Vec::new();

    let script: &[(&str, &str, i64, u32)] = &[
        ("Maya", "okay wait did you actually eat lunch today or just iced coffee", 0, 20),
        ("Liam", "define lunch", 18, 0),
        ("Liam", "does a croissant at 3pm count", 25, 0),
        ("Maya", "liam no 😭", 41, 0),
        ("Maya", "sorry for nagging but pls eat real food", 55, 0),
        ("Liam", "haha i love you, ordering dumplings right now", 82, 0),
        ("Maya", "good!! miss you already", 110, 0),
        ("Liam", "omw over with extra dumplings in 20", 145, 0),
    ];

    // Generate 160 days across 2026 with varied rhythms, late-night bursts, and inside jokes
    for day_idx in 0..160i64 {
        let day_base = start + Duration::days(day_idx * 2);
        for (step, (sender, text, offset_secs, hour_override)) in script.iter().enumerate() {
            let mut ts = day_base + Duration::seconds(*offset_secs);
            if *hour_override == 20 && day_idx % 5 == 0 {
                // Inject 2 AM night-owl sessions
                ts = day_base + Duration::hours(7) + Duration::seconds(*offset_secs);
            }
            let reactions = if step == 3 && day_idx % 4 == 0 {
                vec![Reaction {
                    actor: "Liam".to_string(),
                    emoji: "😂".to_string(),
                }]
            } else {
                Vec::new()
            };
            messages.push(UnifiedMessage {
                timestamp: ts,
                sender: (*sender).to_string(),
                text: (*text).to_string(),
                is_media: false,
                platform: Platform::Whatsapp,
                reactions,
            });
        }

        // Extra playful filler on even days
        if day_idx % 2 == 0 {
            let t = day_base + Duration::hours(3) + Duration::minutes(12);
            messages.push(UnifiedMessage {
                timestamp: t,
                sender: "Maya".to_string(),
                text: "wait sorry random thought: would we survive a zombie apocalypse if you refuse to stop for snacks".to_string(),
                is_media: false,
                platform: Platform::Whatsapp,
                reactions: vec![Reaction {
                    actor: "Liam".to_string(),
                    emoji: "💀".to_string(),
                }],
            });
            messages.push(UnifiedMessage {
                timestamp: t + Duration::seconds(9),
                sender: "Liam".to_string(),
                text: "lmao zero chance, i'd be caught raiding the bakery aisle".to_string(),
                is_media: false,
                platform: Platform::Whatsapp,
                reactions: Vec::new(),
            });
        }
    }

    // Add a standout chaotic minute + long monologue + peak day
    let chaos_base = Utc.with_ymd_and_hms(2026, 8, 14, 2, 17, 0).unwrap();
    let chaos_lines = [
        ("Maya", "WAIT"),
        ("Maya", "DO NOT MOVE"),
        ("Maya", "THERE IS A RACCOON ON THE BALCONY"),
        ("Liam", "WHAT???"),
        ("Maya", "HE HAS A WHOLE BAGEL"),
        ("Liam", "LET HIM COOK 😂"),
        ("Maya", "he is staring directly into my soul"),
        ("Liam", "okay that's his apartment now, sorry",),
    ];
    for (i, (sender, line)) in chaos_lines.iter().enumerate() {
        messages.push(UnifiedMessage {
            timestamp: chaos_base + Duration::seconds((i as i64) * 6),
            sender: (*sender).to_string(),
            text: (*line).to_string(),
            is_media: false,
            platform: Platform::Whatsapp,
            reactions: if i == 4 {
                vec![
                    Reaction { actor: "Liam".to_string(), emoji: "😂".to_string() },
                    Reaction { actor: "Maya".to_string(), emoji: "❤️".to_string() },
                ]
            } else {
                Vec::new()
            },
        });
    }

    messages.push(UnifiedMessage {
        timestamp: Utc.with_ymd_and_hms(2026, 9, 2, 23, 40, 0).unwrap(),
        sender: "Liam".to_string(),
        text: "okay hear me out on my full five-step ranking of every taco spot within four miles of your place because I took notes all summer and number three is controversial only because their salsa verde hits like a jump scare in the best way possible and yes I still owe you two mango aguas frescas".to_string(),
        is_media: false,
        platform: Platform::Whatsapp,
        reactions: vec![Reaction {
            actor: "Maya".to_string(),
            emoji: "❤️".to_string(),
        }],
    });

    messages.sort_by_key(|m| m.timestamp);

    ThreadData {
        id: "demo-thread".to_string(),
        title: "Maya & Liam (Demo)".to_string(),
        platform: Platform::Whatsapp,
        participants: vec!["Maya".to_string(), "Liam".to_string()],
        messages,
    }
}

pub fn build_demo_bundle(upload_id: String) -> DemoBundle {
    let thread = build_demo_thread();
    let summary = summarize_thread(&thread);
    let inspect = InspectResponse {
        upload_id: upload_id.clone(),
        detected_platforms: vec![Platform::Whatsapp],
        available_years: summary.years.clone(),
        threads: vec![summary],
        warnings: Vec::new(),
    };

    let req = AnalyzeRequest {
        upload_id,
        thread_ids: vec!["demo-thread".to_string()],
        partner_a_aliases: vec!["Maya".to_string()],
        partner_b_aliases: vec!["Liam".to_string()],
        partner_a_label: "Maya".to_string(),
        partner_b_label: "Liam".to_string(),
        year_filter: Some(2026),
        tracked_words: vec![
            "sorry".to_string(),
            "love you".to_string(),
            "miss you".to_string(),
            "dumplings".to_string(),
            "omw".to_string(),
        ],
    };

    let report = generate_wrapped_report(&[thread], &req).expect("demo wrapped generation succeeds");
    DemoBundle { inspect, report }
}
