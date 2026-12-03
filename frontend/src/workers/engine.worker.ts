import initSqlJs, { type SqlJsStatic } from "sql.js";
import sqlWasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";

import initWasm, {
  analyze_wrapped,
  get_demo,
  inspect_files,
  word_check,
} from "@/wasm/couple_wrapped_server";
import rustWasmUrl from "@/wasm/couple_wrapped_server_bg.wasm?url";

export type WorkerRequestPayload =
  | {
      type: "inspect";
      names: string[];
      buffers: ArrayBuffer[];
    }
  | {
      type: "analyze";
      payloadJson: string;
    }
  | {
      type: "word-check";
      payloadJson: string;
    }
  | {
      type: "demo";
    };

export type WorkerRequest = WorkerRequestPayload & { id: number };

export type WorkerResponse =
  | { id: number; ok: true; json: string }
  | { id: number; ok: false; error: string };

const IMESSAGE_QUERY = `
  SELECT
    c.ROWID,
    COALESCE(NULLIF(c.display_name, ''), c.chat_identifier) AS thread_title,
    m.guid,
    m.text,
    HEX(m.attributedBody),
    CAST(m.date AS TEXT),
    m.is_from_me,
    m.associated_message_type,
    m.associated_message_guid,
    m.cache_has_attachments,
    COALESCE(h.id, 'Partner') AS handle_id
  FROM chat c
  JOIN chat_message_join cmj ON c.ROWID = cmj.chat_id
  JOIN message m ON m.ROWID = cmj.message_id
  LEFT JOIN handle h ON m.handle_id = h.ROWID
  ORDER BY c.ROWID ASC, m.date ASC
`;

let readyPromise: Promise<void> | null = null;

function installSqliteBridge(SQL: SqlJsStatic): void {
  (globalThis as Record<string, unknown>).__cwQueryImessageDb = (
    bytes: Uint8Array,
  ): string => {
    const db = new SQL.Database(bytes);
    try {
      const stmt = db.prepare(IMESSAGE_QUERY);
      try {
        const rows: Array<{
          chat_id: number;
          title: string;
          guid: string;
          text: string | null;
          attributed_body_hex: string | null;
          date_raw: string;
          is_from_me: boolean;
          assoc_type: number;
          assoc_guid: string | null;
          has_attachments: boolean;
          handle_id: string;
        }> = [];

        while (stmt.step()) {
          const row = stmt.get();
          rows.push({
            chat_id: Number(row[0] ?? 0),
            title: String(row[1] ?? ""),
            guid: String(row[2] ?? ""),
            text: row[3] == null ? null : String(row[3]),
            attributed_body_hex: row[4] == null ? null : String(row[4]),
            date_raw: String(row[5] ?? "0"),
            is_from_me: Number(row[6] ?? 0) !== 0,
            assoc_type: Number(row[7] ?? 0),
            assoc_guid: row[8] == null ? null : String(row[8]),
            has_attachments: Number(row[9] ?? 0) !== 0,
            handle_id: String(row[10] ?? "Partner"),
          });
        }

        return JSON.stringify(rows);
      } finally {
        stmt.free();
      }
    } finally {
      db.close();
    }
  };
}

async function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const [, sqlModule] = await Promise.all([
        initWasm({ module_or_path: rustWasmUrl }),
        initSqlJs({ locateFile: () => sqlWasmUrl }),
      ]);
      installSqliteBridge(sqlModule);
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  await readyPromise;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    await ensureReady();

    let json: string;
    switch (req.type) {
      case "inspect": {
        const byteArrays = req.buffers.map((buf) => new Uint8Array(buf));
        json = inspect_files(req.names, byteArrays);
        break;
      }
      case "analyze": {
        json = analyze_wrapped(req.payloadJson);
        break;
      }
      case "word-check": {
        json = word_check(req.payloadJson);
        break;
      }
      case "demo": {
        json = get_demo();
        break;
      }
    }

    const res: WorkerResponse = { id: req.id, ok: true, json };
    self.postMessage(res);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "string"
          ? err
          : "Unexpected error inside local analysis engine.";
    const res: WorkerResponse = { id: req.id, ok: false, error: message };
    self.postMessage(res);
  }
};
