use std::time::Duration;

use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::AppState;

#[derive(Debug, Deserialize)]
pub struct OEmbedQuery {
    pub url: String,
}

#[derive(Debug, Deserialize)]
pub struct SearchQuery {
    pub q: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ResolvedTrack {
    pub video_id: String,
    pub title: String,
    pub author_name: String,
    pub thumbnail_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SearchTrackResult {
    pub video_id: String,
    pub title: String,
    pub author_name: String,
    pub duration_text: Option<String>,
    pub thumbnail_url: String,
}

#[derive(Debug, Serialize)]
pub struct SearchResponse {
    pub results: Vec<SearchTrackResult>,
    pub warning: Option<String>,
}

#[derive(Debug, Serialize)]
struct MusicErrorBody {
    error: String,
}

pub struct MusicApiError {
    status: StatusCode,
    message: String,
}

impl IntoResponse for MusicApiError {
    fn into_response(self) -> Response {
        (self.status, Json(MusicErrorBody { error: self.message })).into_response()
    }
}

pub fn build_http_client() -> reqwest::Client {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .user_agent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
        .build()
        .unwrap_or_else(|_| reqwest::Client::new())
}

fn is_valid_yt_id(id: &str) -> bool {
    id.len() == 11
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// Extracts an 11-character YouTube video ID from standard watch, music, shorts, embed, or youtu.be URLs.
pub fn extract_youtube_id(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    if is_valid_yt_id(trimmed) {
        return Some(trimmed.to_string());
    }

    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))?;

    let (host, rest) = without_scheme.split_once('/')?;
    let host_lower = host.to_ascii_lowercase();

    if host_lower == "youtu.be" || host_lower == "www.youtu.be" {
        let candidate = rest.split(['?', '#', '/']).next()?.trim();
        return is_valid_yt_id(candidate).then(|| candidate.to_string());
    }

    let is_yt_host = matches!(
        host_lower.as_str(),
        "youtube.com" | "www.youtube.com" | "m.youtube.com" | "music.youtube.com"
    );
    if !is_yt_host {
        return None;
    }

    let (path, query) = rest
        .split_once('?')
        .map(|(p, q)| (p, Some(q)))
        .unwrap_or((rest, None));
    let path_clean = path.split('#').next().unwrap_or(path);

    if path_clean == "watch"
        && let Some(q) = query
    {
        for pair in q.split('&') {
            if let Some((k, v)) = pair.split_once('=')
                && k == "v"
            {
                let candidate = v.split('#').next().unwrap_or(v).trim();
                if is_valid_yt_id(candidate) {
                    return Some(candidate.to_string());
                }
            }
        }
    }

    for prefix in ["shorts/", "embed/", "live/", "v/"] {
        if let Some(after) = path_clean.strip_prefix(prefix) {
            let candidate = after.split(['/', '?', '#']).next()?.trim();
            if is_valid_yt_id(candidate) {
                return Some(candidate.to_string());
            }
        }
    }

    None
}

#[derive(Deserialize)]
struct YoutubeOEmbedPayload {
    title: Option<String>,
    author_name: Option<String>,
    thumbnail_url: Option<String>,
}

pub async fn oembed_handler(
    State(state): State<AppState>,
    Query(query): Query<OEmbedQuery>,
) -> Result<Json<ResolvedTrack>, MusicApiError> {
    let video_id = extract_youtube_id(&query.url).ok_or_else(|| MusicApiError {
        status: StatusCode::BAD_REQUEST,
        message: "Please paste a valid YouTube or YouTube Music link (or 11-character video ID)."
            .to_string(),
    })?;

    let oembed_url = format!(
        "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video_id}&format=json"
    );

    let res = state
        .http
        .get(&oembed_url)
        .send()
        .await
        .map_err(|e| MusicApiError {
            status: StatusCode::BAD_GATEWAY,
            message: format!("Could not reach YouTube metadata service: {e}"),
        })?;

    if !res.status().is_success() {
        return Err(MusicApiError {
            status: StatusCode::BAD_GATEWAY,
            message: format!("YouTube rejected this video (status {}). It may be private or disabled.", res.status()),
        });
    }

    let payload: YoutubeOEmbedPayload = res.json().await.map_err(|e| MusicApiError {
        status: StatusCode::BAD_GATEWAY,
        message: format!("Invalid metadata returned by YouTube: {e}"),
    })?;

    Ok(Json(ResolvedTrack {
        thumbnail_url: payload
            .thumbnail_url
            .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{video_id}/hqdefault.jpg")),
        title: payload
            .title
            .unwrap_or_else(|| "Untitled YouTube Track".to_string()),
        author_name: payload
            .author_name
            .unwrap_or_else(|| "YouTube".to_string()),
        video_id,
    }))
}

pub async fn search_handler(
    State(state): State<AppState>,
    Query(query): Query<SearchQuery>,
) -> Result<Json<SearchResponse>, MusicApiError> {
    let clean = query.q.trim();
    if clean.is_empty() {
        return Err(MusicApiError {
            status: StatusCode::BAD_REQUEST,
            message: "Search query cannot be empty.".to_string(),
        });
    }

    let encoded: String = url_encode(clean);
    let url = format!("https://www.youtube.com/results?search_query={encoded}&sp=EgIQAQ%253D%253D");

    let html = match state
        .http
        .get(&url)
        .header("Accept-Language", "en-US,en;q=0.9")
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => match resp.text().await {
            Ok(text) => text,
            Err(err) => {
                return Ok(Json(SearchResponse {
                    results: Vec::new(),
                    warning: Some(format!("Failed reading YouTube search response: {err}")),
                }));
            }
        },
        Ok(resp) => {
            return Ok(Json(SearchResponse {
                results: Vec::new(),
                warning: Some(format!(
                    "YouTube search returned HTTP {}. Paste a YouTube link directly instead.",
                    resp.status()
                )),
            }));
        }
        Err(err) => {
            return Ok(Json(SearchResponse {
                results: Vec::new(),
                warning: Some(format!(
                    "YouTube search is unreachable ({err}). Paste a YouTube link or upload an MP3 instead."
                )),
            }));
        }
    };

    let results = parse_search_results_from_html(&html, 8);
    let warning = if results.is_empty() {
        Some("No playable search matches parsed. Try pasting a YouTube URL directly.".to_string())
    } else {
        None
    };

    Ok(Json(SearchResponse { results, warning }))
}

fn url_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            b' ' => out.push('+'),
            _ => {
                out.push('%');
                out.push_str(&format!("{b:02X}"));
            }
        }
    }
    out
}

pub fn parse_search_results_from_html(html: &str, limit: usize) -> Vec<SearchTrackResult> {
    let markers = ["var ytInitialData = ", "ytInitialData = "];
    for marker in markers {
        if let Some(start_idx) = html.find(marker) {
            let after = &html[start_idx + marker.len()..];
            if let Some(json_slice) = extract_balanced_json_object(after)
                && let Ok(val) = serde_json::from_str::<Value>(json_slice)
            {
                let mut out = Vec::new();
                collect_video_renderers(&val, &mut out, limit);
                if !out.is_empty() {
                    return out;
                }
            }
        }
    }
    Vec::new()
}

fn extract_balanced_json_object(input: &str) -> Option<&str> {
    let trimmed = input.trim_start();
    if !trimmed.starts_with('{') {
        return None;
    }
    let mut depth = 0usize;
    let mut in_string = false;
    let mut escaped = false;
    for (idx, ch) in trimmed.char_indices() {
        if in_string {
            if escaped {
                escaped = false;
            } else if ch == '\\' {
                escaped = true;
            } else if ch == '"' {
                in_string = false;
            }
            continue;
        }
        match ch {
            '"' => in_string = true,
            '{' => depth += 1,
            '}' => {
                depth = depth.saturating_sub(1);
                if depth == 0 {
                    return Some(&trimmed[..=idx]);
                }
            }
            _ => {}
        }
    }
    None
}

fn collect_video_renderers(val: &Value, out: &mut Vec<SearchTrackResult>, limit: usize) {
    if out.len() >= limit {
        return;
    }
    match val {
        Value::Object(map) => {
            if let Some(vr) = map.get("videoRenderer")
                && let Some(item) = parse_video_renderer(vr)
                && !out.iter().any(|existing| existing.video_id == item.video_id)
            {
                out.push(item);
                if out.len() >= limit {
                    return;
                }
            }
            for child in map.values() {
                collect_video_renderers(child, out, limit);
                if out.len() >= limit {
                    return;
                }
            }
        }
        Value::Array(arr) => {
            for child in arr {
                collect_video_renderers(child, out, limit);
                if out.len() >= limit {
                    return;
                }
            }
        }
        _ => {}
    }
}

fn parse_video_renderer(vr: &Value) -> Option<SearchTrackResult> {
    let video_id = vr.get("videoId")?.as_str()?.trim();
    if !is_valid_yt_id(video_id) {
        return None;
    }

    let title = extract_runs_text(vr.get("title")?)?;
    let author_name = vr
        .get("ownerText")
        .or_else(|| vr.get("longBylineText"))
        .and_then(extract_runs_text)
        .unwrap_or_else(|| "YouTube".to_string());
    let duration_text = vr
        .get("lengthText")
        .and_then(|v| v.get("simpleText").and_then(|s| s.as_str()).map(|s| s.to_string()));
    let thumbnail_url = vr
        .get("thumbnail")
        .and_then(|t| t.get("thumbnails"))
        .and_then(|arr| arr.as_array())
        .and_then(|arr| arr.last())
        .and_then(|t| t.get("url"))
        .and_then(|u| u.as_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"));

    Some(SearchTrackResult {
        video_id: video_id.to_string(),
        title,
        author_name,
        duration_text,
        thumbnail_url,
    })
}

fn extract_runs_text(node: &Value) -> Option<String> {
    if let Some(simple) = node.get("simpleText").and_then(|v| v.as_str()) {
        let trimmed = simple.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    let runs = node.get("runs")?.as_array()?;
    let mut joined = String::new();
    for run in runs {
        if let Some(t) = run.get("text").and_then(|v| v.as_str()) {
            joined.push_str(t);
        }
    }
    let trimmed = joined.trim();
    (!trimmed.is_empty()).then(|| trimmed.to_string())
}
