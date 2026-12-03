interface SearchItem {
  video_id: string;
  title: string;
  author_name: string;
  duration_text: string | null;
  thumbnail_url: string;
}

function extractRunsText(node: unknown): string | null {
  if (!node || typeof node !== "object") return null;
  const rec = node as Record<string, unknown>;
  if (typeof rec.simpleText === "string" && rec.simpleText.trim()) {
    return rec.simpleText.trim();
  }
  if (Array.isArray(rec.runs)) {
    const joined = rec.runs
      .map((r) => (r && typeof r === "object" && typeof (r as Record<string, unknown>).text === "string" ? (r as Record<string, unknown>).text : ""))
      .join("")
      .trim();
    return joined || null;
  }
  return null;
}

function extractBalancedJson(input: string): string | null {
  const start = input.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return input.slice(start, i + 1);
    }
  }
  return null;
}

function collectRenderers(node: unknown, out: SearchItem[], limit: number): void {
  if (out.length >= limit || !node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) {
      collectRenderers(child, out, limit);
      if (out.length >= limit) return;
    }
    return;
  }

  const map = node as Record<string, unknown>;
  if (map.videoRenderer && typeof map.videoRenderer === "object") {
    const vr = map.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === "string" ? vr.videoId.trim() : "";
    const title = extractRunsText(vr.title);
    if (/^[A-Za-z0-9_-]{11}$/.test(videoId) && title && !out.some((x) => x.video_id === videoId)) {
      const author =
        extractRunsText(vr.ownerText) ?? extractRunsText(vr.longBylineText) ?? "YouTube";
      const duration = extractRunsText(vr.lengthText);
      const thumbs = (vr.thumbnail as { thumbnails?: Array<{ url?: string }> } | undefined)
        ?.thumbnails;
      const thumbUrl =
        thumbs?.[thumbs.length - 1]?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      out.push({
        video_id: videoId,
        title,
        author_name: author,
        duration_text: duration,
        thumbnail_url: thumbUrl,
      });
    }
  }

  for (const child of Object.values(map)) {
    collectRenderers(child, out, limit);
    if (out.length >= limit) return;
  }
}

export async function onRequestGet(context: { request: Request }): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const clean = (reqUrl.searchParams.get("q") ?? "").trim();

  if (!clean) {
    return Response.json({ error: "Search query cannot be empty." }, { status: 400 });
  }

  try {
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}&sp=EgIQAQ%253D%253D`;
    const res = await fetch(ytUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!res.ok) {
      return Response.json({
        results: [],
        warning: `YouTube search returned HTTP ${res.status}. Paste a YouTube link directly instead.`,
      });
    }

    const html = await res.text();
    const markers = ["var ytInitialData = ", "ytInitialData = "];
    const results: SearchItem[] = [];

    for (const marker of markers) {
      const idx = html.indexOf(marker);
      if (idx === -1) continue;
      const jsonStr = extractBalancedJson(html.slice(idx + marker.length));
      if (!jsonStr) continue;
      try {
        const parsed = JSON.parse(jsonStr);
        collectRenderers(parsed, results, 8);
        if (results.length > 0) break;
      } catch {
        // continue to next marker
      }
    }

    return Response.json({
      results,
      warning:
        results.length === 0
          ? "No playable search matches parsed. Try pasting a YouTube URL directly."
          : null,
    });
  } catch (err) {
    return Response.json({
      results: [],
      warning:
        err instanceof Error
          ? `Search unavailable (${err.message}). Paste a YouTube URL or upload an MP3 instead.`
          : "Search unavailable. Paste a YouTube URL instead.",
    });
  }
}
