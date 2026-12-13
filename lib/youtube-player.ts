/** YouTube IFrame Player API: just the parts this app uses. */

export type YTPlayer = {
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  /** Not in the documented API, but present in every current player. */
  getVideoData?(): { title?: string };
  destroy(): void;
};

type YTEvents = {
  onReady?: (e: { target: YTPlayer }) => void;
  onError?: (e: { data: number }) => void;
};

export type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: YTEvents;
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YOUTUBE_HOST = "https://www.youtube-nocookie.com";

let ytApi: Promise<YTNamespace> | null = null;

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytApi ??= new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  });
  return ytApi;
}

export type YouTubeMeta = { title: string | null; durationSec: number | null };

/**
 * Loads the video in an off-screen player to read its title and length.
 * Resolves null if YouTube can't play it here (removed, private, or embedding
 * turned off). Stands in for the metadata call the real app makes.
 */
export async function probeYouTubeVideo(videoId: string, timeoutMs = 12000): Promise<YouTubeMeta | null> {
  const YT = await loadYouTubeApi();
  const el = document.createElement("div");
  Object.assign(el.style, { position: "fixed", left: "-10000px", top: "0", width: "320px", height: "180px" });
  document.body.appendChild(el);
  const target = document.createElement("div");
  el.appendChild(target);

  return new Promise((resolve) => {
    let player: YTPlayer | null = null;
    let settled = false;
    const finish = (meta: YouTubeMeta | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      player?.destroy();
      el.remove();
      resolve(meta);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);

    player = new YT.Player(target, {
      videoId,
      host: YOUTUBE_HOST,
      width: "320",
      height: "180",
      playerVars: { autoplay: 0, controls: 0 },
      events: {
        onReady: async ({ target: p }) => {
          // The length can take a moment to arrive after the player is ready.
          let duration = p.getDuration();
          for (let i = 0; i < 20 && !duration; i++) {
            await new Promise((r) => setTimeout(r, 100));
            duration = p.getDuration();
          }
          finish({ title: p.getVideoData?.().title || null, durationSec: duration || null });
        },
        onError: () => finish(null),
      },
    });
  });
}
