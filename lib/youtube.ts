const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * The video ID from anything a user might paste: a watch, youtu.be, shorts,
 * embed or live link, with or without "https://", or a bare ID.
 */
export function parseYouTubeId(input: string): string | null {
  const raw = input.trim();
  if (VIDEO_ID.test(raw)) return raw;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") {
    id = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id =
      url.pathname === "/watch"
        ? url.searchParams.get("v")
        : (url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1] ?? null);
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/** mq is 320×180; hq is 480×360 with letterbox bars that a 16:9 crop removes. */
export function youtubeThumbnail(videoId: string, size: "mq" | "hq" = "mq") {
  return `https://i.ytimg.com/vi/${videoId}/${size}default.jpg`;
}
