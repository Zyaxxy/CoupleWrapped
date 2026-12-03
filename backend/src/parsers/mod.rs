use std::collections::{BTreeSet, HashMap};
use std::io::{Cursor, Read};

use chrono::Datelike;
use zip::ZipArchive;

use crate::models::{Platform, ThreadData, ThreadSummary, UnifiedMessage};

pub mod imessage;
pub mod instagram;
pub mod whatsapp;

#[derive(Debug, Default)]
pub struct ParseOutput {
    pub threads: Vec<ThreadData>,
    pub warnings: Vec<String>,
}

/// Parses one or more uploaded files (`.zip`, `.txt`, `.json`, `.csv`, `.db`) into normalized threads.
pub fn parse_uploaded_files(files: Vec<(String, Vec<u8>)>) -> Result<ParseOutput, String> {
    let mut output = ParseOutput::default();

    for (index, (filename, bytes)) in files.into_iter().enumerate() {
        let lower = filename.to_lowercase();
        let is_zip = bytes.starts_with(b"PK\x03\x04") || lower.ends_with(".zip");

        if is_zip {
            match parse_zip_archive(&filename, &bytes, index) {
                Ok(mut zip_out) => {
                    output.threads.append(&mut zip_out.threads);
                    output.warnings.append(&mut zip_out.warnings);
                }
                Err(err) => output.warnings.push(format!("{filename}: {err}")),
            }
        } else if is_sqlite_bytes(&bytes) || lower.ends_with(".db") || lower.ends_with(".sqlite") {
            match imessage::parse_chat_db(&bytes, &format!("imessage-{index}")) {
                Ok(mut threads) => output.threads.append(&mut threads),
                Err(err) => output.warnings.push(format!("{filename}: {err}")),
            }
        } else if lower.ends_with(".json") {
            match instagram::parse_instagram_json_files(&[(filename.clone(), bytes)], &format!("ig-{index}")) {
                Ok(Some(thread)) => output.threads.push(thread),
                Ok(None) => output.warnings.push(format!("{filename}: no messages found in JSON")),
                Err(err) => output.warnings.push(format!("{filename}: {err}")),
            }
        } else if lower.ends_with(".csv") {
            match imessage::parse_imazing_csv(&bytes, &filename, &format!("imsg-csv-{index}")) {
                Ok(mut threads) => output.threads.append(&mut threads),
                Err(err) => output.warnings.push(format!("{filename}: {err}")),
            }
        } else {
            // Try WhatsApp .txt first, then iMessage exporter .txt
            let text = String::from_utf8_lossy(&bytes);
            if let Some(thread) = whatsapp::parse_whatsapp_text(&text, &filename, &format!("wa-{index}")) {
                output.threads.push(thread);
            } else if let Some(thread) = imessage::parse_imessage_txt(&text, &filename, &format!("imsg-txt-{index}")) {
                output.threads.push(thread);
            } else {
                output.warnings.push(format!(
                    "{filename}: unrecognized text format (expected WhatsApp or iMessage export)"
                ));
            }
        }
    }

    if output.threads.is_empty() {
        let hint = if output.warnings.is_empty() {
            "No supported chat conversations were found in the uploaded file(s).".to_string()
        } else {
            output.warnings.join(" | ")
        };
        return Err(hint);
    }

    // Sort threads by message count descending so the main couple chat appears first
    output.threads.sort_by_key(|a| std::cmp::Reverse(a.messages.len()));

    Ok(output)
}

fn parse_zip_archive(archive_name: &str, bytes: &[u8], file_idx: usize) -> Result<ParseOutput, String> {
    let reader = Cursor::new(bytes);
    let mut archive = ZipArchive::new(reader).map_err(|e| format!("invalid zip archive: {e}"))?;
    let mut output = ParseOutput::default();

    // Group Instagram message_*.json by parent directory so paginated files merge seamlessly
    let mut ig_groups: HashMap<String, Vec<(String, Vec<u8>)>> = HashMap::new();
    let mut txt_entries: Vec<(String, Vec<u8>)> = Vec::new();
    let mut csv_entries: Vec<(String, Vec<u8>)> = Vec::new();
    let mut db_entries: Vec<(String, Vec<u8>)> = Vec::new();

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("failed reading zip entry {i}: {e}"))?;
        if entry.is_dir() {
            continue;
        }
        let entry_name = entry.name().to_string();
        if entry_name.starts_with("__MACOSX/") || entry_name.contains("/._") {
            continue;
        }

        let lower = entry_name.to_lowercase();
        let is_ig_json = lower.ends_with(".json")
            && (lower.contains("message_") || lower.contains("/inbox/"));
        let is_txt = lower.ends_with(".txt");
        let is_csv = lower.ends_with(".csv");
        let is_db = lower.ends_with(".db") || lower.ends_with(".sqlite");

        if !(is_ig_json || is_txt || is_csv || is_db) {
            continue;
        }

        let mut buf = Vec::with_capacity(entry.size().min(64 * 1024 * 1024) as usize);
        entry
            .read_to_end(&mut buf)
            .map_err(|e| format!("failed reading {entry_name}: {e}"))?;

        if is_ig_json {
            let folder = entry_name
                .rsplit_once('/')
                .map(|(dir, _)| dir.to_string())
                .unwrap_or_else(|| archive_name.to_string());
            ig_groups.entry(folder).or_default().push((entry_name, buf));
        } else if is_db || is_sqlite_bytes(&buf) {
            db_entries.push((entry_name, buf));
        } else if is_csv {
            csv_entries.push((entry_name, buf));
        } else if is_txt {
            txt_entries.push((entry_name, buf));
        }
    }

    for (group_idx, (folder, mut json_files)) in ig_groups.into_iter().enumerate() {
        json_files.sort_by(|a, b| a.0.cmp(&b.0));
        let id = format!("ig-{file_idx}-{group_idx}");
        match instagram::parse_instagram_json_files(&json_files, &id) {
            Ok(Some(thread)) => output.threads.push(thread),
            Ok(None) => {}
            Err(err) => output.warnings.push(format!("{folder}: {err}")),
        }
    }

    for (entry_idx, (name, buf)) in txt_entries.into_iter().enumerate() {
        let text = String::from_utf8_lossy(&buf);
        let title = name.rsplit('/').next().unwrap_or(&name);
        if let Some(thread) = whatsapp::parse_whatsapp_text(&text, title, &format!("wa-{file_idx}-{entry_idx}")) {
            output.threads.push(thread);
        } else if let Some(thread) = imessage::parse_imessage_txt(&text, title, &format!("imsg-txt-{file_idx}-{entry_idx}")) {
            output.threads.push(thread);
        }
    }

    for (entry_idx, (name, buf)) in csv_entries.into_iter().enumerate() {
        match imessage::parse_imazing_csv(&buf, &name, &format!("imsg-csv-{file_idx}-{entry_idx}")) {
            Ok(mut threads) => output.threads.append(&mut threads),
            Err(err) => output.warnings.push(format!("{name}: {err}")),
        }
    }

    for (entry_idx, (name, buf)) in db_entries.into_iter().enumerate() {
        match imessage::parse_chat_db(&buf, &format!("imsg-db-{file_idx}-{entry_idx}")) {
            Ok(mut threads) => output.threads.append(&mut threads),
            Err(err) => output.warnings.push(format!("{name}: {err}")),
        }
    }

    Ok(output)
}

pub fn is_sqlite_bytes(bytes: &[u8]) -> bool {
    bytes.len() >= 16 && &bytes[..16] == b"SQLite format 3\0"
}

pub fn finalize_thread(
    id: String,
    title: String,
    platform: Platform,
    mut messages: Vec<UnifiedMessage>,
) -> Option<ThreadData> {
    if messages.is_empty() {
        return None;
    }

    messages.sort_by_key(|m| m.timestamp);

    let mut counts: HashMap<String, usize> = HashMap::new();
    for msg in &messages {
        *counts.entry(msg.sender.clone()).or_insert(0) += 1;
    }

    let mut participants: Vec<(String, usize)> = counts.into_iter().collect();
    participants.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));

    Some(ThreadData {
        id,
        title,
        platform,
        participants: participants.into_iter().map(|(name, _)| name).collect(),
        messages,
    })
}

pub fn summarize_thread(thread: &ThreadData) -> ThreadSummary {
    let mut years = BTreeSet::new();
    for msg in &thread.messages {
        years.insert(msg.timestamp.year());
    }

    ThreadSummary {
        id: thread.id.clone(),
        title: thread.title.clone(),
        platform: thread.platform,
        participants: thread.participants.clone(),
        message_count: thread.messages.len(),
        first_message_at: thread.messages.first().map(|m| m.timestamp),
        last_message_at: thread.messages.last().map(|m| m.timestamp),
        years: years.into_iter().collect(),
    }
}
