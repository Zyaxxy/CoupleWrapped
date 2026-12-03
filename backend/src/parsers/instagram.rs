use chrono::DateTime;
use serde::Deserialize;

use crate::models::{Platform, Reaction, ThreadData, UnifiedMessage};
use crate::parsers::finalize_thread;

#[derive(Debug, Deserialize)]
struct IgExport {
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    messages: Vec<IgMessage>,
}

#[derive(Debug, Deserialize)]
struct IgMessage {
    sender_name: String,
    timestamp_ms: i64,
    #[serde(default)]
    content: Option<String>,
    #[serde(default)]
    reactions: Vec<IgReaction>,
    #[serde(default)]
    is_unsent: bool,
    #[serde(default)]
    photos: Option<Vec<serde_json::Value>>,
    #[serde(default)]
    videos: Option<Vec<serde_json::Value>>,
    #[serde(default)]
    audio_files: Option<Vec<serde_json::Value>>,
    #[serde(default)]
    share: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
struct IgReaction {
    reaction: String,
    actor: String,
}

pub fn parse_instagram_json_files(
    files: &[(String, Vec<u8>)],
    thread_id: &str,
) -> Result<Option<ThreadData>, String> {
    let mut all_messages: Vec<UnifiedMessage> = Vec::new();
    let mut thread_title: Option<String> = None;

    for (name, bytes) in files {
        let parsed: IgExport = serde_json::from_slice(bytes)
            .map_err(|e| format!("failed to parse Instagram JSON {name}: {e}"))?;

        if thread_title.is_none() {
            thread_title = parsed.title.map(|t| decode_meta_mojibake(&t));
        }

        for msg in parsed.messages {
            if msg.is_unsent {
                continue;
            }
            let Some(timestamp) = DateTime::from_timestamp_millis(msg.timestamp_ms) else {
                continue;
            };

            let sender = decode_meta_mojibake(&msg.sender_name);
            let raw_text = msg
                .content
                .as_deref()
                .map(decode_meta_mojibake)
                .unwrap_or_default();

            let has_media = msg.photos.as_ref().is_some_and(|v| !v.is_empty())
                || msg.videos.as_ref().is_some_and(|v| !v.is_empty())
                || msg.audio_files.as_ref().is_some_and(|v| !v.is_empty())
                || msg.share.is_some();

            // Skip generic Meta system lines when there is no actual message
            if is_ig_system_noise(&raw_text) && !has_media {
                continue;
            }

            let reactions = msg
                .reactions
                .into_iter()
                .map(|r| Reaction {
                    actor: decode_meta_mojibake(&r.actor),
                    emoji: decode_meta_mojibake(&r.reaction),
                })
                .collect();

            all_messages.push(UnifiedMessage {
                timestamp,
                sender,
                text: raw_text,
                is_media: has_media,
                platform: Platform::Instagram,
                reactions,
            });
        }
    }

    let title = thread_title.unwrap_or_else(|| "Instagram DM".to_string());
    Ok(finalize_thread(
        thread_id.to_string(),
        title,
        Platform::Instagram,
        all_messages,
    ))
}

/// Meta JSON exports encode UTF-8 bytes as Latin-1 `\u00xx` escapes.
/// Converts strings whose codepoints are all `<= 0xFF` back into clean UTF-8 when valid.
pub fn decode_meta_mojibake(input: &str) -> String {
    if input.is_ascii() {
        return input.to_string();
    }
    if input.chars().all(|c| (c as u32) <= 0xFF) {
        let bytes: Vec<u8> = input.chars().map(|c| c as u8).collect();
        if let Ok(decoded) = String::from_utf8(bytes) {
            return decoded;
        }
    }
    input.to_string()
}

fn is_ig_system_noise(text: &str) -> bool {
    let lower = text.trim().to_lowercase();
    lower.starts_with("liked a message")
        || lower.starts_with("reacted ") && lower.ends_with(" to your message")
}
