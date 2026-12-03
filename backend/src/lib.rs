pub mod analyzer;
pub mod demo;
pub mod models;
#[cfg(feature = "server")]
pub mod music;
pub mod parsers;
#[cfg(feature = "wasm")]
pub mod wasm;

use std::collections::BTreeSet;

use crate::models::{InspectResponse, Platform, ThreadData};
use crate::parsers::{parse_uploaded_files, summarize_thread};

/// Parses uploaded files and builds the normalized `InspectResponse` alongside raw `ThreadData`.
pub fn inspect_files_to_threads(
    files: Vec<(String, Vec<u8>)>,
    upload_id: String,
) -> Result<(InspectResponse, Vec<ThreadData>), String> {
    if files.is_empty() {
        return Err("No files were uploaded.".to_string());
    }

    let parsed = parse_uploaded_files(files)?;

    let mut platforms_set = BTreeSet::new();
    let mut years_set = BTreeSet::new();
    let mut summaries = Vec::with_capacity(parsed.threads.len());

    for t in &parsed.threads {
        platforms_set.insert(t.platform);
        let s = summarize_thread(t);
        for y in &s.years {
            years_set.insert(*y);
        }
        summaries.push(s);
    }

    let response = InspectResponse {
        upload_id,
        detected_platforms: platforms_set.into_iter().collect::<Vec<Platform>>(),
        threads: summaries,
        available_years: years_set.into_iter().collect::<Vec<i32>>(),
        warnings: parsed.warnings,
    };

    Ok((response, parsed.threads))
}

#[cfg(feature = "server")]
mod server {
    use std::collections::HashMap;
    use std::sync::Arc;
    use std::time::{Duration, Instant};

    use axum::extract::{DefaultBodyLimit, Multipart, State};
    use axum::http::StatusCode;
    use axum::response::{IntoResponse, Response};
    use axum::routing::{get, post};
    use axum::{Json, Router};
    use serde::Serialize;
    use tokio::sync::RwLock;
    use tower_http::cors::CorsLayer;
    use uuid::Uuid;

    use crate::analyzer::{check_single_phrase, generate_wrapped_report};
    use crate::demo::{build_demo_bundle, build_demo_thread};
    use crate::inspect_files_to_threads;
    use crate::models::{
        AnalyzeRequest, DemoBundle, InspectResponse, ThreadData, WordCheckRequest, WordComparison,
        WrappedReport,
    };
    use crate::music;

    const SESSION_TTL: Duration = Duration::from_secs(30 * 60);
    const MAX_UPLOAD_BYTES: usize = 256 * 1024 * 1024; // 256 MB

    #[derive(Clone)]
    pub struct AppState {
        sessions: Arc<RwLock<HashMap<String, CachedSession>>>,
        pub http: reqwest::Client,
    }

    struct CachedSession {
        threads: Vec<ThreadData>,
        created_at: Instant,
    }

    impl Default for AppState {
        fn default() -> Self {
            Self {
                sessions: Arc::new(RwLock::new(HashMap::new())),
                http: music::build_http_client(),
            }
        }
    }

    #[derive(Serialize)]
    struct ErrorBody {
        error: String,
    }

    struct ApiError {
        status: StatusCode,
        message: String,
    }

    impl ApiError {
        fn bad_request(msg: impl Into<String>) -> Self {
            Self {
                status: StatusCode::BAD_REQUEST,
                message: msg.into(),
            }
        }

        fn not_found(msg: impl Into<String>) -> Self {
            Self {
                status: StatusCode::NOT_FOUND,
                message: msg.into(),
            }
        }
    }

    impl IntoResponse for ApiError {
        fn into_response(self) -> Response {
            (self.status, Json(ErrorBody { error: self.message })).into_response()
        }
    }

    pub fn build_router(state: AppState) -> Router {
        Router::new()
            .route("/api/health", get(health))
            .route("/api/inspect", post(inspect_upload))
            .route("/api/analyze", post(analyze_wrapped))
            .route("/api/word-check", post(word_check))
            .route("/api/demo", get(get_demo))
            .route("/api/music/oembed", get(music::oembed_handler))
            .route("/api/music/search", get(music::search_handler))
            .layer(DefaultBodyLimit::max(MAX_UPLOAD_BYTES))
            .layer(CorsLayer::permissive())
            .with_state(state)
    }

    async fn health() -> impl IntoResponse {
        Json(serde_json::json!({ "status": "ok", "service": "couple-wrapped-server" }))
    }

    async fn inspect_upload(
        State(state): State<AppState>,
        mut multipart: Multipart,
    ) -> Result<Json<InspectResponse>, ApiError> {
        let mut files: Vec<(String, Vec<u8>)> = Vec::new();

        while let Some(field) = multipart
            .next_field()
            .await
            .map_err(|e| ApiError::bad_request(format!("multipart read error: {e}")))?
        {
            let filename = field
                .file_name()
                .map(|s| s.to_string())
                .unwrap_or_else(|| format!("upload-{}.bin", files.len()));
            let bytes = field
                .bytes()
                .await
                .map_err(|e| ApiError::bad_request(format!("failed reading {filename}: {e}")))?;

            if !bytes.is_empty() {
                files.push((filename, bytes.to_vec()));
            }
        }

        let upload_id = Uuid::new_v4().to_string();
        let (response, threads) =
            inspect_files_to_threads(files, upload_id.clone()).map_err(ApiError::bad_request)?;
        store_session(&state, upload_id, threads).await;

        Ok(Json(response))
    }

    async fn analyze_wrapped(
        State(state): State<AppState>,
        Json(req): Json<AnalyzeRequest>,
    ) -> Result<Json<WrappedReport>, ApiError> {
        let threads = {
            let guard = state.sessions.read().await;
            guard
                .get(&req.upload_id)
                .map(|s| s.threads.clone())
                .ok_or_else(|| {
                    ApiError::not_found(
                        "Upload session expired or not found. Please re-upload your chat export.",
                    )
                })?
        };

        let report = generate_wrapped_report(&threads, &req).map_err(ApiError::bad_request)?;
        Ok(Json(report))
    }

    async fn word_check(
        State(state): State<AppState>,
        Json(req): Json<WordCheckRequest>,
    ) -> Result<Json<WordComparison>, ApiError> {
        let threads = {
            let guard = state.sessions.read().await;
            guard
                .get(&req.upload_id)
                .map(|s| s.threads.clone())
                .ok_or_else(|| {
                    ApiError::not_found(
                        "Upload session expired or not found. Please re-upload your chat export.",
                    )
                })?
        };

        let result = check_single_phrase(
            &threads,
            &req.thread_ids,
            &req.partner_a_aliases,
            &req.partner_b_aliases,
            req.year_filter,
            &req.phrase,
        )
        .map_err(ApiError::bad_request)?;

        Ok(Json(result))
    }

    async fn get_demo(State(state): State<AppState>) -> Json<DemoBundle> {
        let upload_id = format!("demo-{}", Uuid::new_v4());
        let thread = build_demo_thread();
        store_session(&state, upload_id.clone(), vec![thread]).await;
        Json(build_demo_bundle(upload_id))
    }

    async fn store_session(state: &AppState, upload_id: String, threads: Vec<ThreadData>) {
        let mut guard = state.sessions.write().await;
        let now = Instant::now();
        guard.retain(|_, v| now.duration_since(v.created_at) < SESSION_TTL);
        if guard.len() >= 16
            && let Some(oldest_key) = guard
                .iter()
                .min_by_key(|(_, v)| v.created_at)
                .map(|(k, _)| k.clone())
        {
            guard.remove(&oldest_key);
        }
        guard.insert(
            upload_id,
            CachedSession {
                threads,
                created_at: now,
            },
        );
    }
}

#[cfg(feature = "server")]
pub use server::{build_router, AppState};
