function isValidYtId(id: string): boolean {
  return /^[A-Za-z0-9_-]{11}$/.test(id);
}

function extractYoutubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (isValidYtId(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be" || host === "www.youtu.be") {
      const seg = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      return isValidYtId(seg) ? seg : null;
    }
    const isYt =
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com";
    if (!isYt) return null;

    const v = parsed.searchParams.get("v");
    if (v && isValidYtId(v)) return v;

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") &&
      isValidYtId(parts[1])
    ) {
      return parts[1];
    }
  } catch {
    return null;
  }
  return null;
}

export async function onRequestGet(context: { request: Request }): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const rawUrl = reqUrl.searchParams.get("url") ?? "";
  const videoId = extractYoutubeId(rawUrl);

  if (!videoId) {
    return Response.json(
      { error: "Please paste a valid YouTube or YouTube Music link (or 11-character video ID)." },
      { status: 400 },
    );
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`,
    )}&format=json`;
    const upstream = await fetch(oembedUrl, {
      headers: { Accept: "application/json" },
    });

    if (!upstream.ok) {
      return Response.json(
        { error: `YouTube rejected this video (status ${upstream.status}).` },
        { status: 502 },
      );
    }

    const data = (await upstream.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    return Response.json({
      video_id: videoId,
      title: data.title || "Untitled YouTube Track",
      author_name: data.author_name || "YouTube",
      thumbnail_url:
        data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Failed to resolve YouTube metadata." },
      { status: 502 },
    );
  }
}
