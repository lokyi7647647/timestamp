"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from "react";
import { youtubeThumbnail } from "@/lib/youtube";
import { loadYouTubeApi, YOUTUBE_HOST, type YTPlayer } from "@/lib/youtube-player";

/** What the video page needs from either player. */
export type PlayerHandle = {
  seek(seconds: number): void;
  /** Current position, or null before the player is ready. */
  getTime(): number | null;
};

/**
 * `startAfter` holds the player back, showing the video's thumbnail, until it
 * settles: starting YouTube's embed is heavy enough to make the page's
 * entrance animation stutter. Pressing play, or seeking, starts it at once.
 */
export function YoutubePlayer({
  videoId,
  ref,
  startAfter,
}: {
  videoId: string;
  ref?: Ref<PlayerHandle>;
  startAfter?: () => Promise<unknown>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  // A seek requested before the player is ready runs once it is.
  const pendingSeek = useRef<number | null>(null);
  // Starts the player now, instead of after `startAfter`.
  const startNow = useRef<() => void>(() => {});
  const playOnReady = useRef(false);
  const [started, setStarted] = useState(false);
  const waitToStart = useEffectEvent(() => startAfter?.() ?? Promise.resolve());

  useImperativeHandle(
    ref,
    () => ({
      seek(seconds) {
        const player = playerRef.current;
        if (player && readyRef.current) {
          player.seekTo(seconds, true);
          player.playVideo();
        } else {
          pendingSeek.current = seconds;
          startNow.current();
        }
      },
      getTime() {
        return readyRef.current ? (playerRef.current?.getCurrentTime() ?? null) : null;
      },
    }),
    [],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let alive = true;
    const now = new Promise<void>((resolve) => (startNow.current = resolve));
    void Promise.race([waitToStart().catch(() => undefined), now])
      .then(() => {
        if (alive) setStarted(true);
        return loadYouTubeApi();
      })
      .then((YT) => {
        if (!alive) return;
        // The API replaces this element with an iframe, so React must not own it.
        const el = document.createElement("div");
        host.appendChild(el);
        playerRef.current = new YT.Player(el, {
          videoId,
          host: YOUTUBE_HOST,
          width: "100%",
          height: "100%",
          playerVars: { rel: 0, playsinline: 1, iv_load_policy: 3 },
          events: {
            onReady: ({ target }) => {
              readyRef.current = true;
              if (pendingSeek.current !== null) {
                target.seekTo(pendingSeek.current, true);
                target.playVideo();
                pendingSeek.current = null;
              } else if (playOnReady.current) {
                target.playVideo();
              }
            },
          },
        });
      });
    return () => {
      alive = false;
      startNow.current = () => {};
      playOnReady.current = false;
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
      host.replaceChildren();
      setStarted(false);
    };
  }, [videoId]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-zinc-950">
      {/* Under the player, so it shows until the player has drawn itself over it. */}
      <Image
        src={youtubeThumbnail(videoId, "hq")}
        alt=""
        fill
        sizes="(min-width: 1024px) 60vw, 100vw"
        className="object-cover"
      />
      <div ref={hostRef} className="absolute inset-0 [&_iframe]:size-full" />
      {!started && (
        <button
          type="button"
          onClick={() => {
            playOnReady.current = true;
            startNow.current();
          }}
          className="group absolute inset-0 grid place-items-center"
        >
          <span className="grid size-16 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition group-hover:scale-105 group-hover:bg-black/70">
            <svg viewBox="0 0 24 24" className="ml-1 size-7" fill="currentColor" aria-hidden>
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" />
            </svg>
          </span>
          <span className="sr-only">Play video</span>
        </button>
      )}
    </div>
  );
}

/** Plays a file from the user's computer, through an object URL. */
export function LocalVideoPlayer({ src, ref }: { src: string; ref?: Ref<PlayerHandle> }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      seek(seconds) {
        const video = videoRef.current;
        if (!video) return;
        video.currentTime = seconds;
        void video.play().catch(() => {});
      },
      getTime() {
        return videoRef.current?.currentTime ?? null;
      },
    }),
    [],
  );

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-zinc-950">
      <video ref={videoRef} src={src} controls playsInline className="absolute inset-0 size-full" />
    </div>
  );
}
