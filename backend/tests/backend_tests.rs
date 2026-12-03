use std::io::Write;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use couple_wrapped_server::analyzer::{check_single_phrase, generate_wrapped_report};
use couple_wrapped_server::models::{AnalyzeRequest, DemoBundle, InspectResponse, Platform, WordComparison, WrappedReport};
use couple_wrapped_server::music::{extract_youtube_id, parse_search_results_from_html};
use couple_wrapped_server::parsers::parse_uploaded_files;
use couple_wrapped_server::{build_router, AppState};
use http_body_util::BodyExt;
use rusqlite::Connection;
use tempfile::NamedTempFile;
use tower::ServiceExt;
use zip::write::SimpleFileOptions;
use zip::ZipWriter;

fn make_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
    let mut buf = Vec::new();
    {
        let mut zip = ZipWriter::new(std::io::Cursor::new(&mut buf));
        let options = SimpleFileOptions::default();
        for (name, data) in entries {
            zip.start_file(*name, options).unwrap();
            zip.write_all(data).unwrap();
        }
        zip.finish().unwrap();
    }
    buf
}

#[test]
fn parses_whatsapp_android_ios_multiline_and_zip() {
    let chat_txt = "\
25/10/2025, 22:10 - Messages and calls are end-to-end encrypted.
25/10/2025, 22:11 - Maya: sorry I'm late!
carrying two coffees rn
25/10/2025, 22:12 - Liam: haha love you
25/10/2025, 22:12 - Liam: <Media omitted>
[10/26/25, 2:15:30\u{202f}AM] Maya: wait are you awake 😂
";
    let zip_bytes = make_zip(&[("_chat.txt", chat_txt.as_bytes())]);
    let out = parse_uploaded_files(vec![("whatsapp_export.zip".to_string(), zip_bytes)]).unwrap();

    assert_eq!(out.threads.len(), 1);
    let t = &out.threads[0];
    assert_eq!(t.platform, Platform::Whatsapp);
    assert_eq!(t.messages.len(), 4);
    assert!(t.messages[0].text.contains("carrying two coffees rn"));
    assert!(t.messages[2].is_media);
    assert_eq!(t.messages[3].sender, "Maya");
}

#[test]
fn parses_instagram_zip_with_mojibake_and_pagination() {
    let part1 = r#"{
        "title": "Maya & Liam",
        "messages": [
            {
                "sender_name": "Maya",
                "timestamp_ms": 1767236400000,
                "content": "happy new year \u00f0\u009f\u0098\u0082",
                "reactions": [{"reaction": "\u00e2\u009d\u00a4\u00ef\u00b8\u008f", "actor": "Liam"}]
            }
        ]
    }"#;
    let part2 = r#"{
        "title": "Maya & Liam",
        "messages": [
            {
                "sender_name": "Liam",
                "timestamp_ms": 1767236460000,
                "content": "sorry already sleepy haha"
            }
        ]
    }"#;

    let zip_bytes = make_zip(&[
        ("your_instagram_activity/messages/inbox/maya_123/message_1.json", part1.as_bytes()),
        ("your_instagram_activity/messages/inbox/maya_123/message_2.json", part2.as_bytes()),
    ]);

    let out = parse_uploaded_files(vec![("instagram.zip".to_string(), zip_bytes)]).unwrap();
    assert_eq!(out.threads.len(), 1);
    let t = &out.threads[0];
    assert_eq!(t.platform, Platform::Instagram);
    assert_eq!(t.messages.len(), 2);
    assert!(t.messages[0].text.contains("😂"));
    assert_eq!(t.messages[0].reactions[0].emoji, "❤️");
}

#[test]
fn parses_imessage_chat_db_and_imazing_csv() {
    // 1. Build synthetic chat.db
    let tmp = NamedTempFile::new().unwrap();
    {
        let conn = Connection::open(tmp.path()).unwrap();
        conn.execute_batch(
            "CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, chat_identifier TEXT, display_name TEXT);
             CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT);
             CREATE TABLE message (
                ROWID INTEGER PRIMARY KEY,
                guid TEXT,
                text TEXT,
                attributedBody BLOB,
                date INTEGER,
                is_from_me INTEGER,
                handle_id INTEGER,
                associated_message_type INTEGER,
                associated_message_guid TEXT,
                cache_has_attachments INTEGER
             );
             CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER);
             INSERT INTO chat VALUES (1, '+15550199', 'Maya');
             INSERT INTO handle VALUES (1, '+15550199');
             INSERT INTO message VALUES (1, 'MSG-1', 'miss you already', NULL, 788918400000000000, 0, 1, 0, NULL, 0);
             INSERT INTO message VALUES (2, 'MSG-2', 'on my way with tacos', NULL, 788918460000000000, 1, 0, 0, NULL, 0);
             INSERT INTO message VALUES (3, 'TAP-1', NULL, NULL, 788918470000000000, 0, 1, 2000, 'p:0/MSG-2', 0);
             INSERT INTO chat_message_join VALUES (1, 1);
             INSERT INTO chat_message_join VALUES (1, 2);
             INSERT INTO chat_message_join VALUES (1, 3);",
        )
        .unwrap();
    }
    let db_bytes = std::fs::read(tmp.path()).unwrap();
    let db_out = parse_uploaded_files(vec![("chat.db".to_string(), db_bytes)]).unwrap();
    assert_eq!(db_out.threads.len(), 1);
    assert_eq!(db_out.threads[0].platform, Platform::Imessage);
    assert_eq!(db_out.threads[0].messages.len(), 2);
    assert_eq!(db_out.threads[0].messages[1].reactions[0].emoji, "❤️");

    // 2. Test iMazing CSV
    let csv_data = "\
Chat Session,Message Date,Sender Name,Type,Text
Maya,2026-02-14 02:10:00,Maya,Incoming,sorry forgot to text back 😂
Maya,2026-02-14 02:10:15,Me,Outgoing,haha all good love you
";
    let csv_out = parse_uploaded_files(vec![("imessage.csv".to_string(), csv_data.as_bytes().to_vec())]).unwrap();
    assert_eq!(csv_out.threads.len(), 1);
    assert_eq!(csv_out.threads[0].messages.len(), 2);
}

#[test]
fn computes_analytics_and_word_checks() {
    let chat_txt = "\
01/03/2026, 02:01 - Maya: soooorry!! luv you 😂
01/03/2026, 02:01 - Maya: wait sry
01/03/2026, 02:01 - Maya: look outside 😂
01/03/2026, 02:01 - Liam: haha lob you too 😂
01/03/2026, 02:01 - Maya: raccoon eating pizza
";
    let parsed = parse_uploaded_files(vec![("chat.txt".to_string(), chat_txt.as_bytes().to_vec())]).unwrap();
    let req = AnalyzeRequest {
        upload_id: "test".to_string(),
        thread_ids: vec![parsed.threads[0].id.clone()],
        partner_a_aliases: vec!["Maya".to_string()],
        partner_b_aliases: vec!["Liam".to_string()],
        partner_a_label: "Maya".to_string(),
        partner_b_label: "Liam".to_string(),
        year_filter: Some(2026),
        tracked_words: vec!["sorry".to_string(), "love you".to_string(), "raccoon".to_string()],
    };
    let report = generate_wrapped_report(&parsed.threads, &req).unwrap();
    assert_eq!(report.total_messages, 5);
    assert_eq!(report.partner_a.max_double_text_streak, 3);
    // "soooorry" + "sry" both counted for "sorry"
    assert_eq!(report.word_comparisons[0].partner_a_count, 2);
    // "luv you" + "lob you" both counted for "love you"
    assert_eq!(report.word_comparisons[1].partner_a_count, 1);
    assert_eq!(report.word_comparisons[1].partner_b_count, 1);
    assert_eq!(report.word_comparisons[2].total, 1);
    assert_eq!(report.top_emojis[0].emoji, "😂");
    assert_eq!(report.top_emojis[0].count, 3);
    assert!(report.funny_moments.most_chaotic_minute.is_some());

    let live = check_single_phrase(
        &parsed.threads,
        &req.thread_ids,
        &req.partner_a_aliases,
        &req.partner_b_aliases,
        Some(2026),
        "piza",
    )
    .unwrap();
    assert_eq!(live.partner_a_count, 1);
}

#[test]
fn computes_ghosted_days_and_late_replies() {
    let chat_txt = "\
01/03/2026, 10:00 - Maya: good morning
01/03/2026, 12:00 - Liam: hey just saw this
01/03/2026, 12:02 - Maya: all good
01/03/2026, 18:30 - Liam: back from work!
05/03/2026, 09:00 - Maya: we survived 3 ghosted days
";
    let parsed = parse_uploaded_files(vec![("ghost.txt".to_string(), chat_txt.as_bytes().to_vec())]).unwrap();
    let req = AnalyzeRequest {
        upload_id: "ghost-test".to_string(),
        thread_ids: vec![parsed.threads[0].id.clone()],
        partner_a_aliases: vec!["Maya".to_string()],
        partner_b_aliases: vec!["Liam".to_string()],
        partner_a_label: "Maya".to_string(),
        partner_b_label: "Liam".to_string(),
        year_filter: Some(2026),
        tracked_words: vec!["ghosted".to_string()],
    };
    let report = generate_wrapped_report(&parsed.threads, &req).unwrap();
    // Span is Mar 1..Mar 5 (5 days), talked on Mar 1 and Mar 5 (2 days) -> 3 ghosted days (Mar 2, 3, 4)
    assert_eq!(report.total_span_days, 5);
    assert_eq!(report.days_talked, 2);
    assert_eq!(report.ghosted_days, 3);
    assert_eq!(report.longest_ghost_streak_days, 3);
    assert_eq!(report.longest_ghost_streak_range, "Mar 02 – Mar 04, 2026");

    // Liam replied after 2h (10:00 -> 12:00) AND 6h 28m (12:02 -> 18:30) -> 2 late replies (30m+)
    assert_eq!(report.partner_b.late_replies_count, 2);
    assert_eq!(report.partner_a.late_replies_count, 0);
    assert_eq!(report.partner_b.slowest_reply_seconds, 23280);
    let slowest = report.funny_moments.slowest_reply.expect("slowest reply present");
    assert_eq!(slowest.responder, "Liam");
    assert_eq!(slowest.seconds, 23280);
}

#[tokio::test]
async fn axum_api_demo_inspect_and_analyze_flow() {
    let app = build_router(AppState::default());

    // 1. Health check
    let res = app
        .clone()
        .oneshot(Request::builder().uri("/api/health").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);

    // 2. Demo bundle + live word check
    let demo_res = app
        .clone()
        .oneshot(Request::builder().uri("/api/demo").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(demo_res.status(), StatusCode::OK);
    let body_bytes = demo_res.into_body().collect().await.unwrap().to_bytes();
    let demo: DemoBundle = serde_json::from_slice(&body_bytes).unwrap();
    assert!(demo.report.total_messages > 500);

    let wc_payload = serde_json::json!({
        "upload_id": demo.inspect.upload_id,
        "thread_ids": ["demo-thread"],
        "partner_a_aliases": ["Maya"],
        "partner_b_aliases": ["Liam"],
        "year_filter": 2026,
        "phrase": "dumplings"
    });
    let wc_res = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/word-check")
                .header("content-type", "application/json")
                .body(Body::from(wc_payload.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(wc_res.status(), StatusCode::OK);
    let wc_bytes = wc_res.into_body().collect().await.unwrap().to_bytes();
    let wc: WordComparison = serde_json::from_slice(&wc_bytes).unwrap();
    assert!(wc.total > 0);

    // 3. Multipart /api/inspect -> /api/analyze
    let chat_txt = "14/02/2026, 21:00 - Alex: love you\n14/02/2026, 21:01 - Sam: love you more 😂\n";
    let zip_bytes = make_zip(&[("_chat.txt", chat_txt.as_bytes())]);
    let boundary = "----CoupleWrappedBoundary123";
    let mut multipart_body = Vec::new();
    multipart_body.extend_from_slice(
        format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"chat.zip\"\r\nContent-Type: application/zip\r\n\r\n"
        )
        .as_bytes(),
    );
    multipart_body.extend_from_slice(&zip_bytes);
    multipart_body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());

    let inspect_res = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/inspect")
                .header(
                    "content-type",
                    format!("multipart/form-data; boundary={boundary}"),
                )
                .body(Body::from(multipart_body))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(inspect_res.status(), StatusCode::OK);
    let inspect_bytes = inspect_res.into_body().collect().await.unwrap().to_bytes();
    let inspect: InspectResponse = serde_json::from_slice(&inspect_bytes).unwrap();
    assert_eq!(inspect.threads.len(), 1);

    let analyze_req = AnalyzeRequest {
        upload_id: inspect.upload_id,
        thread_ids: vec![inspect.threads[0].id.clone()],
        partner_a_aliases: vec!["Alex".to_string()],
        partner_b_aliases: vec!["Sam".to_string()],
        partner_a_label: "Alex".to_string(),
        partner_b_label: "Sam".to_string(),
        year_filter: Some(2026),
        tracked_words: vec!["love you".to_string()],
    };
    let analyze_res = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/analyze")
                .header("content-type", "application/json")
                .body(Body::from(serde_json::to_string(&analyze_req).unwrap()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(analyze_res.status(), StatusCode::OK);
    let report_bytes = analyze_res.into_body().collect().await.unwrap().to_bytes();
    let report: WrappedReport = serde_json::from_slice(&report_bytes).unwrap();
    assert_eq!(report.total_messages, 2);
}

#[test]
fn extracts_youtube_video_ids_from_supported_urls() {
    assert_eq!(
        extract_youtube_id("dQw4w9WgXcQ").as_deref(),
        Some("dQw4w9WgXcQ")
    );
    assert_eq!(
        extract_youtube_id("https://www.youtube.com/watch?v=xVWeRnStdSA&t=42s").as_deref(),
        Some("xVWeRnStdSA")
    );
    assert_eq!(
        extract_youtube_id("https://music.youtube.com/watch?v=2Vv-BfVoq4g&si=abc").as_deref(),
        Some("2Vv-BfVoq4g")
    );
    assert_eq!(
        extract_youtube_id("https://youtu.be/JGwWNGJdvx8?si=xyz").as_deref(),
        Some("JGwWNGJdvx8")
    );
    assert_eq!(
        extract_youtube_id("https://www.youtube.com/shorts/abcdefghijk").as_deref(),
        Some("abcdefghijk")
    );
    assert_eq!(extract_youtube_id("https://example.com/watch?v=dQw4w9WgXcQ"), None);
    assert_eq!(extract_youtube_id("not-a-valid-id"), None);
}

#[test]
fn parses_youtube_search_results_from_yt_initial_data_html() {
    let fixture = r#"
        <html><head></head><body><script>
        var ytInitialData = {
            "contents": {
                "twoColumnSearchResultsRenderer": {
                    "primaryContents": {
                        "sectionListRenderer": {
                            "contents": [{
                                "itemSectionRenderer": {
                                    "contents": [
                                        {
                                            "videoRenderer": {
                                                "videoId": "5qap5aO4i9A",
                                                "title": { "runs": [{ "text": "Pink + White" }] },
                                                "ownerText": { "runs": [{ "text": "Frank Ocean" }] },
                                                "lengthText": { "simpleText": "3:05" },
                                                "thumbnail": { "thumbnails": [{ "url": "https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg" }] }
                                            }
                                        },
                                        {
                                            "videoRenderer": {
                                                "videoId": "5qap5aO4i9A",
                                                "title": { "runs": [{ "text": "Duplicate Should Skip" }] }
                                            }
                                        }
                                    ]
                                }
                            }]
                        }
                    }
                }
            }
        };
        </script></body></html>
    "#;

    let results = parse_search_results_from_html(fixture, 8);
    assert_eq!(results.len(), 1);
    assert_eq!(results[0].video_id, "5qap5aO4i9A");
    assert_eq!(results[0].title, "Pink + White");
    assert_eq!(results[0].author_name, "Frank Ocean");
    assert_eq!(results[0].duration_text.as_deref(), Some("3:05"));
}

#[tokio::test]
async fn music_endpoints_validate_bad_inputs() {
    let app = build_router(AppState::default());

    let bad_oembed = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/music/oembed?url=https://evil.example/foo")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(bad_oembed.status(), StatusCode::BAD_REQUEST);

    let bad_search = app
        .oneshot(
            Request::builder()
                .uri("/api/music/search?q=%20%20")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(bad_search.status(), StatusCode::BAD_REQUEST);
}
