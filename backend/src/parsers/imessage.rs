use std::collections::HashMap;
#[cfg(feature = "server")]
use std::io::Write;
use std::sync::OnceLock;

use chrono::{DateTime, NaiveDateTime, Utc};
use regex::Regex;
#[cfg(feature = "server")]
use rusqlite::{Connection, OpenFlags};
#[cfg(feature = "server")]
use tempfile::NamedTempFile;

use crate::models::{Platform, Reaction, ThreadData, UnifiedMessage};
use crate::parsers::finalize_thread;

/// Cocoa / CoreData epoch offset: seconds between 1970-01-01 and 2001-01-01.
const APPLE_EPOCH_OFFSET_SECS: i64 = 978_307_200;

#[derive(Clone, Debug, serde::Deserialize)]
pub struct ImessageDbRow {
    pub chat_id: i64,
    pub title: String,
    pub guid: String,
    pub text: Option<String>,
    #[serde(default)]
    pub attributed_body_hex: Option<String>,
    #[serde(skip)]
    pub attributed_body: Option<Vec<u8>>,
    #[serde(deserialize_with = "deserialize_i64_flexible")]
    pub date_raw: i64,
    pub is_from_me: bool,
    #[serde(default)]
    pub assoc_type: i64,
    pub assoc_guid: Option<String>,
    #[serde(default)]
    pub has_attachments: bool,
    pub handle_id: String,
}

fn deserialize_i64_flexible<'de, D>(deserializer: D) -> Result<i64, D::Error>
where
    D: serde::Deserializer<'de>,
{
    struct Visitor;
    impl<'de> serde::de::Visitor<'de> for Visitor {
        type Value = i64;
        fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
            f.write_str("an integer or numeric string")
        }
        fn visit_i64<E: serde::de::Error>(self, v: i64) -> Result<i64, E> {
            Ok(v)
        }
        fn visit_u64<E: serde::de::Error>(self, v: u64) -> Result<i64, E> {
            i64::try_from(v).map_err(|_| E::custom("integer out of i64 range"))
        }
        fn visit_f64<E: serde::de::Error>(self, v: f64) -> Result<i64, E> {
            Ok(v as i64)
        }
        fn visit_str<E: serde::de::Error>(self, v: &str) -> Result<i64, E> {
            v.trim().parse::<i64>().map_err(E::custom)
        }
    }
    deserializer.deserialize_any(Visitor)
}

#[cfg(all(feature = "wasm", not(feature = "server")))]
fn decode_hex_bytes(hex: &str) -> Option<Vec<u8>> {
    let clean = hex.trim();
    if clean.is_empty() || !clean.len().is_multiple_of(2) {
        return None;
    }
    let mut out = Vec::with_capacity(clean.len() / 2);
    for chunk in clean.as_bytes().as_chunks::<2>().0 {
        let s = std::str::from_utf8(chunk).ok()?;
        let byte = u8::from_str_radix(s, 16).ok()?;
        out.push(byte);
    }
    Some(out)
}

#[cfg(feature = "server")]
/// Parses a macOS `~/Library/Messages/chat.db` SQLite database via a temporary read-only file
/// that is deleted immediately when the function exits.
pub fn parse_chat_db(bytes: &[u8], prefix_id: &str) -> Result<Vec<ThreadData>, String> {
    let mut tmp = NamedTempFile::new().map_err(|e| format!("failed to allocate temp file: {e}"))?;
    tmp.write_all(bytes)
        .map_err(|e| format!("failed writing SQLite bytes: {e}"))?;
    tmp.flush()
        .map_err(|e| format!("failed flushing SQLite bytes: {e}"))?;

    let conn = Connection::open_with_flags(tmp.path(), OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("failed opening iMessage chat.db: {e}"))?;

    let mut stmt = conn
        .prepare(
            "SELECT
                c.ROWID,
                COALESCE(NULLIF(c.display_name, ''), c.chat_identifier) AS thread_title,
                m.guid,
                m.text,
                m.attributedBody,
                m.date,
                m.is_from_me,
                m.associated_message_type,
                m.associated_message_guid,
                m.cache_has_attachments,
                COALESCE(h.id, 'Partner') AS handle_id
             FROM chat c
             JOIN chat_message_join cmj ON c.ROWID = cmj.chat_id
             JOIN message m ON m.ROWID = cmj.message_id
             LEFT JOIN handle h ON m.handle_id = h.ROWID
             ORDER BY c.ROWID ASC, m.date ASC",
        )
        .map_err(|e| format!("unexpected chat.db schema: {e}"))?;

    let row_iter = stmt
        .query_map([], |row| {
            Ok(ImessageDbRow {
                chat_id: row.get(0)?,
                title: row.get(1)?,
                guid: row.get(2)?,
                text: row.get(3)?,
                attributed_body_hex: None,
                attributed_body: row.get(4)?,
                date_raw: row.get(5)?,
                is_from_me: row.get::<_, i64>(6)? != 0,
                assoc_type: row.get::<_, Option<i64>>(7)?.unwrap_or(0),
                assoc_guid: row.get(8)?,
                has_attachments: row.get::<_, Option<i64>>(9)?.unwrap_or(0) != 0,
                handle_id: row.get(10)?,
            })
        })
        .map_err(|e| format!("failed querying chat.db: {e}"))?;

    let mut rows = Vec::new();
    for row_res in row_iter {
        rows.push(row_res.map_err(|e| format!("row decode error: {e}"))?);
    }

    parse_imessage_rows(rows, prefix_id)
}

#[cfg(all(feature = "wasm", not(feature = "server")))]
/// Parses a macOS `~/Library/Messages/chat.db` SQLite database in WASM using the
/// worker-provided `sql.js` bridge (`globalThis.__cwQueryImessageDb`).
pub fn parse_chat_db(bytes: &[u8], prefix_id: &str) -> Result<Vec<ThreadData>, String> {
    let json = crate::wasm::query_imessage_db_via_js(bytes)?;
    let mut rows: Vec<ImessageDbRow> =
        serde_json::from_str(&json).map_err(|e| format!("invalid chat.db query rows: {e}"))?;
    for row in &mut rows {
        if row.attributed_body.is_none()
            && let Some(hex) = row.attributed_body_hex.as_deref()
        {
            row.attributed_body = decode_hex_bytes(hex);
        }
    }
    parse_imessage_rows(rows, prefix_id)
}

#[cfg(all(not(feature = "server"), not(feature = "wasm")))]
pub fn parse_chat_db(_bytes: &[u8], _prefix_id: &str) -> Result<Vec<ThreadData>, String> {
    Err("SQLite chat.db parsing requires either the 'server' or 'wasm' feature.".to_string())
}

pub fn parse_imessage_rows(
    rows: Vec<ImessageDbRow>,
    prefix_id: &str,
) -> Result<Vec<ThreadData>, String> {
    struct ChatBucket {
        title: String,
        messages: Vec<UnifiedMessage>,
        guid_to_idx: HashMap<String, usize>,
        pending_reactions: Vec<(String, Reaction)>,
    }

    let mut buckets: HashMap<i64, ChatBucket> = HashMap::new();

    for row in rows {
        let bucket = buckets.entry(row.chat_id).or_insert_with(|| ChatBucket {
            title: row.title.clone(),
            messages: Vec::new(),
            guid_to_idx: HashMap::new(),
            pending_reactions: Vec::new(),
        });

        let sender = if row.is_from_me {
            "Me".to_string()
        } else {
            row.handle_id.clone()
        };

        // Tapbacks (2000..=2005) attach reactions onto target messages
        if let Some(emoji) = tapback_emoji(row.assoc_type) {
            if let Some(target_guid) = row.assoc_guid.as_deref().map(strip_tapback_guid_prefix) {
                bucket.pending_reactions.push((
                    target_guid.to_string(),
                    Reaction {
                        actor: sender,
                        emoji: emoji.to_string(),
                    },
                ));
            }
            continue;
        }

        let Some(timestamp) = apple_date_to_utc(row.date_raw) else {
            continue;
        };

        let body = row
            .text
            .filter(|s| !s.trim().is_empty())
            .or_else(|| {
                row.attributed_body
                    .as_deref()
                    .and_then(extract_attributed_body_text)
            })
            .unwrap_or_default();

        if body.is_empty() && !row.has_attachments {
            continue;
        }

        let idx = bucket.messages.len();
        bucket.guid_to_idx.insert(row.guid, idx);
        bucket.messages.push(UnifiedMessage {
            timestamp,
            sender,
            text: body,
            is_media: row.has_attachments,
            platform: Platform::Imessage,
            reactions: Vec::new(),
        });
    }

    let mut threads = Vec::new();
    for (chat_id, mut bucket) in buckets {
        for (target_guid, reaction) in bucket.pending_reactions {
            if let Some(&idx) = bucket.guid_to_idx.get(&target_guid) {
                bucket.messages[idx].reactions.push(reaction);
            }
        }
        if let Some(thread) = finalize_thread(
            format!("{prefix_id}-{chat_id}"),
            bucket.title,
            Platform::Imessage,
            bucket.messages,
        ) {
            threads.push(thread);
        }
    }

    Ok(threads)
}

/// Parses CSV exports produced by iMazing or similar iMessage tools.
pub fn parse_imazing_csv(bytes: &[u8], filename: &str, prefix_id: &str) -> Result<Vec<ThreadData>, String> {
    let mut rdr = csv::ReaderBuilder::new()
        .flexible(true)
        .from_reader(bytes);

    let headers = rdr
        .headers()
        .map_err(|e| format!("invalid CSV headers: {e}"))?
        .clone();

    let find_col = |candidates: &[&str]| -> Option<usize> {
        headers.iter().position(|h| {
            let lower = h.trim().to_lowercase();
            candidates.iter().any(|c| lower == *c)
        })
    };

    let col_date = find_col(&["message date", "date", "timestamp", "sent date"])
        .ok_or_else(|| "CSV missing date column".to_string())?;
    let col_text = find_col(&["text", "message", "body", "content"])
        .ok_or_else(|| "CSV missing text/message column".to_string())?;
    let col_sender = find_col(&["sender name", "sender", "from", "sender id"]);
    let col_type = find_col(&["type", "direction"]);
    let col_chat = find_col(&["chat session", "chat", "thread"]);
    let col_attach = find_col(&["attachment", "attachments"]);

    let mut grouped: HashMap<String, Vec<UnifiedMessage>> = HashMap::new();

    for result in rdr.records() {
        let record = match result {
            Ok(r) => r,
            Err(_) => continue,
        };
        let date_str = record.get(col_date).unwrap_or("").trim();
        let Some(timestamp) = parse_flexible_datetime(date_str) else {
            continue;
        };

        let text = record.get(col_text).unwrap_or("").trim().to_string();
        let is_media = col_attach
            .and_then(|i| record.get(i))
            .is_some_and(|v| !v.trim().is_empty());

        if text.is_empty() && !is_media {
            continue;
        }

        let mut sender = col_sender
            .and_then(|i| record.get(i))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_default();

        if sender.is_empty() {
            let msg_type = col_type.and_then(|i| record.get(i)).unwrap_or("").to_lowercase();
            sender = if msg_type.contains("out") || msg_type.contains("sent") {
                "Me".to_string()
            } else {
                "Partner".to_string()
            };
        }

        let chat_name = col_chat
            .and_then(|i| record.get(i))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| {
                filename
                    .strip_suffix(".csv")
                    .unwrap_or(filename)
                    .to_string()
            });

        grouped.entry(chat_name).or_default().push(UnifiedMessage {
            timestamp,
            sender,
            text,
            is_media,
            platform: Platform::Imessage,
            reactions: Vec::new(),
        });
    }

    let mut threads = Vec::new();
    for (idx, (chat_name, msgs)) in grouped.into_iter().enumerate() {
        if let Some(thread) = finalize_thread(
            format!("{prefix_id}-{idx}"),
            chat_name,
            Platform::Imessage,
            msgs,
        ) {
            threads.push(thread);
        }
    }

    if threads.is_empty() {
        return Err("no parseable iMessage rows found in CSV".to_string());
    }

    Ok(threads)
}

/// Parses plain-text exports generated by `imessage-exporter` or iMazing TXT.
pub fn parse_imessage_txt(raw: &str, filename: &str, thread_id: &str) -> Option<ThreadData> {
    static DATE_RE: OnceLock<Regex> = OnceLock::new();
    let date_re = DATE_RE.get_or_init(|| {
        Regex::new(
            r"^([A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}\s+\d{1,2}:\d{2}:\d{2}\s*[AP]M|\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})$",
        )
        .expect("valid iMessage txt date regex")
    });

    let lines: Vec<&str> = raw.lines().collect();
    let mut messages: Vec<UnifiedMessage> = Vec::new();
    let mut i = 0usize;

    while i < lines.len() {
        let line = lines[i].trim();
        if date_re.is_match(line)
            && let Some(ts) = parse_flexible_datetime(line)
        {
            let sender = lines
                .get(i + 1)
                .map(|s| s.trim().trim_end_matches(':').to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Me".to_string());
            let mut body_lines = Vec::new();
            let mut j = i + 2;
            while j < lines.len() {
                let next_trimmed = lines[j].trim();
                if date_re.is_match(next_trimmed) {
                    break;
                }
                if !next_trimmed.is_empty() {
                    body_lines.push(next_trimmed);
                }
                j += 1;
            }
            let text = body_lines.join("\n");
            if !text.is_empty() {
                messages.push(UnifiedMessage {
                    timestamp: ts,
                    sender,
                    text,
                    is_media: false,
                    platform: Platform::Imessage,
                    reactions: Vec::new(),
                });
            }
            i = j;
            continue;
        }
        i += 1;
    }

    let title = filename.strip_suffix(".txt").unwrap_or(filename).to_string();
    finalize_thread(thread_id.to_string(), title, Platform::Imessage, messages)
}

fn apple_date_to_utc(raw: i64) -> Option<DateTime<Utc>> {
    if raw == 0 {
        return None;
    }
    // macOS High Sierra+ stores nanoseconds since 2001-01-01; older DBs store seconds.
    let secs_since_apple = if raw.abs() > 1_000_000_000_000 {
        raw / 1_000_000_000
    } else {
        raw
    };
    DateTime::from_timestamp(secs_since_apple + APPLE_EPOCH_OFFSET_SECS, 0)
}

fn tapback_emoji(assoc_type: i64) -> Option<&'static str> {
    match assoc_type {
        2000 => Some("❤️"),
        2001 => Some("👍"),
        2002 => Some("👎"),
        2003 => Some("😂"),
        2004 => Some("‼️"),
        2005 => Some("❓"),
        _ => None,
    }
}

fn strip_tapback_guid_prefix(guid: &str) -> &str {
    // Apple stores e.g. "p:0/ABCD-1234" or "bp:ABCD-1234"
    guid.rsplit_once('/').map(|(_, g)| g).unwrap_or_else(|| {
        guid.rsplit_once(':').map(|(_, g)| g).unwrap_or(guid)
    })
}

/// Extracts UTF-8 text from Apple's NSAttributedString `typedstream` blob when `message.text` is NULL.
fn extract_attributed_body_text(blob: &[u8]) -> Option<String> {
    let marker = b"NSString";
    let pos = blob.windows(marker.len()).position(|w| w == marker)?;
    let tail = &blob[pos + marker.len()..];
    // Skip typedstream header bytes until '+' (0x2B) length tag
    let plus_pos = tail.iter().position(|&b| b == b'+')?;
    let after_plus = tail.get(plus_pos + 1..)?;
    let &len_byte = after_plus.first()?;
    let (len, start_idx) = if len_byte < 0x80 {
        (len_byte as usize, 1usize)
    } else if len_byte == 0x81 && after_plus.len() >= 3 {
        let l = u16::from_le_bytes([after_plus[1], after_plus[2]]) as usize;
        (l, 3usize)
    } else {
        return None;
    };
    let slice = after_plus.get(start_idx..start_idx + len)?;
    String::from_utf8(slice.to_vec())
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn parse_flexible_datetime(raw: &str) -> Option<DateTime<Utc>> {
    let clean = raw.replace("  ", " ");
    if let Ok(dt) = DateTime::parse_from_rfc3339(&clean) {
        return Some(dt.with_timezone(&Utc));
    }
    let formats = [
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%m/%d/%Y %I:%M:%S %p",
        "%m/%d/%Y %I:%M %p",
        "%m/%d/%Y %H:%M:%S",
        "%m/%d/%Y %H:%M",
        "%d/%m/%Y %H:%M:%S",
        "%d/%m/%Y %H:%M",
        "%b %d, %Y %I:%M:%S %p",
        "%b %d, %Y %I:%M %p",
    ];
    for fmt in formats {
        if let Ok(naive) = NaiveDateTime::parse_from_str(&clean, fmt) {
            return Some(DateTime::from_naive_utc_and_offset(naive, Utc));
        }
    }
    None
}
