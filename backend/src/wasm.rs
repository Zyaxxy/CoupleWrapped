use std::cell::{Cell, RefCell};
use std::collections::{HashMap, VecDeque};

use wasm_bindgen::prelude::*;

use crate::analyzer::{check_single_phrase, generate_wrapped_report};
use crate::demo::{build_demo_bundle, build_demo_thread};
use crate::inspect_files_to_threads;
use crate::models::{AnalyzeRequest, ThreadData, WordCheckRequest};

const MAX_CACHED_SESSIONS: usize = 6;

thread_local! {
    static SESSIONS: RefCell<HashMap<String, Vec<ThreadData>>> = RefCell::new(HashMap::new());
    static SESSION_ORDER: RefCell<VecDeque<String>> = const { RefCell::new(VecDeque::new()) };
    static NEXT_ID: Cell<u64> = const { Cell::new(1) };
}

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = globalThis, js_name = __cwQueryImessageDb, catch)]
    fn js_query_imessage_db(bytes: &[u8]) -> Result<String, JsValue>;
}

pub(crate) fn query_imessage_db_via_js(bytes: &[u8]) -> Result<String, String> {
    js_query_imessage_db(bytes).map_err(|err| {
        err.as_string()
            .unwrap_or_else(|| format!("SQLite WASM query failed: {err:?}"))
    })
}

fn next_session_id(prefix: &str) -> String {
    let seq = NEXT_ID.with(|c| {
        let cur = c.get();
        c.set(cur + 1);
        cur
    });
    format!("{prefix}-{seq}")
}

fn store_session(upload_id: String, threads: Vec<ThreadData>) {
    SESSIONS.with(|sessions| {
        SESSION_ORDER.with(|order| {
            let mut map = sessions.borrow_mut();
            let mut queue = order.borrow_mut();

            if !map.contains_key(&upload_id) {
                queue.push_back(upload_id.clone());
            }
            while queue.len() > MAX_CACHED_SESSIONS {
                if let Some(oldest) = queue.pop_front() {
                    map.remove(&oldest);
                }
            }
            map.insert(upload_id, threads);
        });
    });
}

fn get_session_threads(upload_id: &str) -> Result<Vec<ThreadData>, JsValue> {
    SESSIONS.with(|sessions| {
        sessions
            .borrow()
            .get(upload_id)
            .cloned()
            .ok_or_else(|| {
                JsValue::from_str(
                    "Upload session not found in browser memory. Please re-upload your chat export.",
                )
            })
    })
}

fn to_js_err(msg: impl Into<String>) -> JsValue {
    JsValue::from_str(&msg.into())
}

#[wasm_bindgen]
pub fn inspect_files(names: Vec<String>, files: js_sys::Array) -> Result<String, JsValue> {
    if names.len() != files.length() as usize {
        return Err(to_js_err("Mismatched file names and buffers."));
    }

    let mut pairs: Vec<(String, Vec<u8>)> = Vec::with_capacity(names.len());
    for (idx, name) in names.into_iter().enumerate() {
        let item = files.get(idx as u32);
        let u8arr = js_sys::Uint8Array::new(&item);
        let bytes = u8arr.to_vec();
        if !bytes.is_empty() {
            pairs.push((name, bytes));
        }
    }

    let upload_id = next_session_id("local");
    let (response, threads) = inspect_files_to_threads(pairs, upload_id.clone()).map_err(to_js_err)?;
    store_session(upload_id, threads);

    serde_json::to_string(&response).map_err(|e| to_js_err(format!("JSON encode error: {e}")))
}

#[wasm_bindgen]
pub fn analyze_wrapped(request_json: &str) -> Result<String, JsValue> {
    let req: AnalyzeRequest = serde_json::from_str(request_json)
        .map_err(|e| to_js_err(format!("Invalid analyze request: {e}")))?;
    let threads = get_session_threads(&req.upload_id)?;
    let report = generate_wrapped_report(&threads, &req).map_err(to_js_err)?;
    serde_json::to_string(&report).map_err(|e| to_js_err(format!("JSON encode error: {e}")))
}

#[wasm_bindgen]
pub fn word_check(request_json: &str) -> Result<String, JsValue> {
    let req: WordCheckRequest = serde_json::from_str(request_json)
        .map_err(|e| to_js_err(format!("Invalid word-check request: {e}")))?;
    let threads = get_session_threads(&req.upload_id)?;
    let result = check_single_phrase(
        &threads,
        &req.thread_ids,
        &req.partner_a_aliases,
        &req.partner_b_aliases,
        req.year_filter,
        &req.phrase,
    )
    .map_err(to_js_err)?;
    serde_json::to_string(&result).map_err(|e| to_js_err(format!("JSON encode error: {e}")))
}

#[wasm_bindgen]
pub fn get_demo() -> Result<String, JsValue> {
    let upload_id = next_session_id("demo");
    let thread = build_demo_thread();
    store_session(upload_id.clone(), vec![thread]);
    let bundle = build_demo_bundle(upload_id);
    serde_json::to_string(&bundle).map_err(|e| to_js_err(format!("JSON encode error: {e}")))
}
