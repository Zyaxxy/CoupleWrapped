import type {
  ResolvedYoutubeTrack,
  YoutubeSearchResponse,
} from "@/types/music";
import type {
  AnalyzeRequest,
  DemoBundle,
  InspectResponse,
  WordComparison,
  WrappedReport,
} from "@/types/wrapped";
import EngineWorker from "@/workers/engine.worker?worker";
import type {
  WorkerRequest,
  WorkerRequestPayload,
  WorkerResponse,
} from "@/workers/engine.worker";

type PendingCall = {
  resolve: (json: string) => void;
  reject: (err: Error) => void;
};

let workerInstance: Worker | null = null;
let nextRequestId = 1;
const pendingCalls = new Map<number, PendingCall>();

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new EngineWorker();
    workerInstance.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const pending = pendingCalls.get(msg.id);
      if (!pending) return;
      pendingCalls.delete(msg.id);
      if (msg.ok) {
        pending.resolve(msg.json);
      } else {
        pending.reject(new Error(msg.error));
      }
    };
    workerInstance.onerror = (event) => {
      const error = new Error(event.message || "Local analysis worker crashed.");
      for (const [, pending] of pendingCalls) {
        pending.reject(error);
      }
      pendingCalls.clear();
      workerInstance?.terminate();
      workerInstance = null;
    };
  }
  return workerInstance;
}

function callWorker<T>(
  request: WorkerRequestPayload,
  transfer: Transferable[] = [],
): Promise<T> {
  const id = nextRequestId++;
  const worker = getWorker();
  return new Promise<string>((resolve, reject) => {
    pendingCalls.set(id, { resolve, reject });
    worker.postMessage({ ...request, id } as WorkerRequest, transfer);
  }).then((json) => JSON.parse(json) as T);
}

export async function inspectChats(files: File[]): Promise<InspectResponse> {
  const names = files.map((file) => file.name);
  const buffers = await Promise.all(files.map((file) => file.arrayBuffer()));
  return callWorker<InspectResponse>(
    { type: "inspect", names, buffers },
    buffers,
  );
}

export async function analyzeChats(payload: AnalyzeRequest): Promise<WrappedReport> {
  return callWorker<WrappedReport>({
    type: "analyze",
    payloadJson: JSON.stringify(payload),
  });
}

export async function checkWordPhrase(params: {
  upload_id: string;
  thread_ids: string[];
  partner_a_aliases: string[];
  partner_b_aliases: string[];
  year_filter: number | null;
  phrase: string;
}): Promise<WordComparison> {
  return callWorker<WordComparison>({
    type: "word-check",
    payloadJson: JSON.stringify(params),
  });
}

export async function fetchDemoBundle(): Promise<DemoBundle> {
  return callWorker<DemoBundle>({ type: "demo" });
}

const YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Pure client-side extraction of an 11-character YouTube video ID from
 * youtube.com, music.youtube.com, youtu.be, shorts, or raw IDs.
 */
export function extractYoutubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YT_ID_REGEX.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be" || host === "www.youtu.be") {
      const seg = url.pathname.split("/").filter(Boolean)[0] ?? "";
      return YT_ID_REGEX.test(seg) ? seg : null;
    }
    const isYt =
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com";
    if (!isYt) return null;

    const v = url.searchParams.get("v");
    if (v && YT_ID_REGEX.test(v)) return v;

    const parts = url.pathname.split("/").filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === "shorts" ||
        parts[0] === "embed" ||
        parts[0] === "live" ||
        parts[0] === "v") &&
      YT_ID_REGEX.test(parts[1])
    ) {
      return parts[1];
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves YouTube metadata via edge/server `/api/music/oembed`, falling back to
 * CORS-friendly `noembed.com`, and ultimately a pure client-side fallback so pasting
 * any YouTube link works even on 100% static hosts.
 */
export async function resolveYoutubeUrl(input: string): Promise<ResolvedYoutubeTrack> {
  const videoId = extractYoutubeId(input);
  if (!videoId) {
    throw new Error(
      "Please paste a valid YouTube or YouTube Music link (or 11-character video ID).",
    );
  }

  // 1. Try Cloudflare Pages Function / local Rust server endpoint
  try {
    const res = await fetch(`/api/music/oembed?url=${encodeURIComponent(input.trim())}`);
    if (res.ok) {
      const data = (await res.json()) as ResolvedYoutubeTrack;
      if (data?.video_id) return data;
    }
  } catch {
    // Fall through to CORS oEmbed mirror
  }

  // 2. Try CORS-enabled noembed mirror
  try {
    const noembedRes = await fetch(
      `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`,
    );
    if (noembedRes.ok) {
      const data = (await noembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
        error?: string;
      };
      if (data.title && !data.error) {
        return {
          video_id: videoId,
          title: data.title,
          author_name: data.author_name || "YouTube",
          thumbnail_url:
            data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        };
      }
    }
  } catch {
    // Fall through to local fallback (YT.Player.getVideoData() enriches on load)
  }

  return {
    video_id: videoId,
    title: "YouTube Track",
    author_name: "YouTube",
    thumbnail_url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export async function searchYoutubeTracks(query: string): Promise<YoutubeSearchResponse> {
  const clean = query.trim();
  if (!clean) {
    throw new Error("Enter a song title or artist to search.");
  }

  try {
    const res = await fetch(`/api/music/search?q=${encodeURIComponent(clean)}`);
    if (!res.ok) {
      return {
        results: [],
        warning:
          "Live YouTube search requires Cloudflare Pages Functions or the local dev server. Paste any YouTube link, browse the curated crate, or drop an MP3 instead!",
      };
    }
    return (await res.json()) as YoutubeSearchResponse;
  } catch {
    return {
      results: [],
      warning:
        "Live YouTube search is unavailable offline. Paste any YouTube link, pick from the curated crate, or drop an MP3.",
    };
  }
}
