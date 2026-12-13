"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { DEMO_CHAPTERS, DEMO_TRANSCRIPT } from "@/lib/demo-transcript";
import { rankByKeywords } from "@/lib/mock-search";
import { loadYouTubeApi, YOUTUBE_HOST, type YTPlayer } from "@/lib/youtube-player";

/**
 * Landing-page demo: a scripted, looping walkthrough. A fake cursor types a
 * description, runs the search, clicks a result, and the (muted) YouTube
 * player jumps to that line. Results come from searching the video's real
 * transcript (lib/demo-transcript.ts) by keyword overlap; the real app
 * searches with an LLM.
 */
const VIDEO = {
  id: "QL4_4GAWvPs",
  title: "ALL of linear algebra in 7 minutes",
  credit: "KoothBrush",
  durationSec: 422,
};

/**
 * Two players are stacked. The one on screen is never seeked: YouTube flashes
 * a pause icon in the middle of the player after every seek, so the next
 * moment is cued up on the hidden player while the user types, and clicking a
 * result just cuts to it.
 */
const SLOTS = 2;

type Result = { start: number; text: string; chapter: string; confidence: number };

const LINES = DEMO_TRANSCRIPT.map((line) => ({ ...line, context: DEMO_CHAPTERS[line.chapter] }));

function search(query: string): Result[] {
  return rankByKeywords(LINES, query).map(({ item, confidence }) => ({
    start: item.start,
    text: item.text,
    chapter: item.context,
    confidence,
  }));
}

function formatTime(sec: number) {
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* --- Demo script ------------------------------------------------------ */

/** Each round: type the query, search, then click result number `pick`. */
const SCENARIOS = [
  { query: "when they explain eigenvalues", pick: 0 },
  { query: "what happens if the determinant is zero", pick: 0 },
  { query: "gaussian elimination", pick: 0 },
];

/** How long YouTube shows its pause icon after playback starts. */
const ICON_FADE_MS = 3800;

/**
 * Roughly how long a round takes from its start to the click. The hidden
 * player starts this far before the moment, so it reaches it about on time.
 */
const LEAD_SEC = 9;

/** How long to watch the clip before the next round. */
const WATCH_MS = 7000;

class Cancelled extends Error {}

type Point = { x: number; y: number };

export function HeroDemo() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [phase, setPhase] = useState<"idle" | "searching" | "results">("idle");
  const [results, setResults] = useState<Result[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [active, setActive] = useState<Result | null>(null);
  const [cursor, setCursor] = useState<Point & { visible: boolean; pressed: boolean }>({
    x: 0,
    y: 0,
    visible: false,
    pressed: false,
  });
  const [ripple, setRipple] = useState<(Point & { key: number }) | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const findRef = useRef<HTMLSpanElement>(null);
  const resultRefs = useRef<(HTMLLIElement | null)[]>([]);
  const hostRefs = useRef<(HTMLDivElement | null)[]>([]);
  const playersRef = useRef<(YTPlayer | null)[]>([]);
  const readyRef = useRef<boolean[]>([]);
  const shownRef = useRef<number | null>(null);
  const cursorRef = useRef<Point>({ x: 0, y: 0 });

  // Run the script once the demo scrolls into view.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let alive = true;

    const wait = (ms: number) =>
      new Promise<void>((resolve, reject) =>
        setTimeout(() => (alive ? resolve() : reject(new Cancelled())), ms),
      );

    const pointAt = (el: Element | null, dx = 0.5, dy = 0.5): Point => {
      if (!el) return cursorRef.current;
      const r = el.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      return { x: r.left - box.left + r.width * dx, y: r.top - box.top + r.height * dy };
    };

    const moveTo = async (p: Point, ms = 800) => {
      cursorRef.current = p;
      setCursor((c) => ({ ...c, ...p, visible: true }));
      await wait(ms);
    };

    const click = async () => {
      const { x, y } = cursorRef.current;
      setCursor((c) => ({ ...c, pressed: true }));
      setRipple({ x, y, key: Date.now() });
      await wait(170);
      setCursor((c) => ({ ...c, pressed: false }));
      await wait(130);
    };

    const until = async (ok: () => boolean, maxMs: number) => {
      for (let waited = 0; waited < maxMs; waited += 100) {
        if (ok()) return true;
        await wait(100);
      }
      return ok();
    };

    /**
     * Start the hidden player a little before `t`. Resolves with the time it
     * started playing, or null if it never did.
     */
    const cue = async (slot: number, t: number) => {
      if (!(await until(() => !!readyRef.current[slot], 15000))) return null;
      const player = playersRef.current[slot]!;
      player.mute();
      player.seekTo(Math.max(0, t - LEAD_SEC), true);
      player.playVideo();
      const playing = await until(() => player.getPlayerState() === 1, 8000);
      return playing ? Date.now() : null;
    };

    const startPlayers = async () => {
      const YT = await loadYouTubeApi();
      for (let slot = 0; slot < SLOTS; slot++) {
        const host = hostRefs.current[slot];
        if (!alive || !host || playersRef.current[slot]) continue;
        // The API replaces this element with an iframe, so React must not own it.
        const el = document.createElement("div");
        host.appendChild(el);
        playersRef.current[slot] = new YT.Player(el, {
          videoId: VIDEO.id,
          host: YOUTUBE_HOST,
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 0, mute: 1, controls: 0, rel: 0, playsinline: 1, disablekb: 1, iv_load_policy: 3 },
          events: {
            onReady: ({ target }) => {
              target.mute();
              readyRef.current[slot] = true;
            },
          },
        });
      }
    };

    const script = async () => {
      // Reduced motion: show the end state of the first round, no animation.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const { query: q, pick } = SCENARIOS[0];
        const res = search(q);
        setQuery(q);
        setResults(res);
        setPhase("results");
        setActive(res[pick] ?? null);
        return;
      }

      startPlayers();
      let round = 0;
      cursorRef.current = { x: root.clientWidth * 0.85, y: root.clientHeight * 0.9 };
      setCursor((c) => ({ ...c, ...cursorRef.current }));
      await wait(400);

      for (;;) {
        for (const { query: q, pick } of SCENARIOS) {
          // The search is deterministic, so the clip can be cued before the
          // results appear.
          const res = search(q);
          const idx = Math.min(pick, res.length - 1);
          const slot = round++ % SLOTS;
          const cued = idx >= 0 ? cue(slot, res[idx].start).catch(() => null) : null;

          setQuery("");
          setResults([]);
          setPhase("idle");
          setHover(null);
          setActive(null);
          await wait(500);

          // Click into the search bar and type.
          await moveTo(pointAt(inputRef.current, 0.25));
          await click();
          setFocused(true);
          for (let i = 1; i <= q.length; i++) {
            setQuery(q.slice(0, i));
            await wait(38 + Math.random() * 55);
          }
          await wait(350);

          // Search.
          await moveTo(pointAt(findRef.current), 600);
          await click();
          setFocused(false);
          setPhase("searching");
          await wait(900);
          setResults(res);
          setPhase("results");
          await wait(1200);

          // Pick a result and cut to the player that is already there.
          if (idx >= 0) {
            await moveTo(pointAt(resultRefs.current[idx], 0.3, 0.5));
            setHover(idx);
            await wait(300);
            await click();
            // Normally cued long ago; if not, hold the cut until the icon is gone.
            const since = await cued;
            if (since !== null) {
              await wait(Math.max(0, since + ICON_FADE_MS - Date.now()));
              const previous = shownRef.current;
              shownRef.current = slot;
              setShown(slot);
              if (previous !== null && previous !== slot) playersRef.current[previous]?.pauseVideo();
            }
            setActive(res[idx]);
            const p = cursorRef.current;
            await moveTo({ x: p.x + 40, y: p.y + 36 }, 1200);
          }
          await wait(WATCH_MS);
        }
      }
    };

    let started = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) {
          started = true;
          observer.disconnect();
          script().catch((e) => {
            if (!(e instanceof Cancelled)) throw e;
          });
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(root);

    return () => {
      alive = false;
      observer.disconnect();
      playersRef.current.forEach((player) => player?.destroy());
      playersRef.current = [];
      readyRef.current = [];
      shownRef.current = null;
    };
  }, []);

  // Move the playhead along while a clip plays.
  useEffect(() => {
    if (!active) return;
    let t = active.start;
    const id = setInterval(() => {
      const slot = shownRef.current;
      const player = slot === null ? null : playersRef.current[slot];
      t = slot !== null && readyRef.current[slot] && player ? player.getCurrentTime() : t + 0.25;
      setNow(t);
    }, 250);
    return () => clearInterval(id);
  }, [active]);

  const playhead = active ? Math.max(now, active.start) : 0;

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label="Demo: someone types a description of a moment, gets timestamped results, clicks one, and the video jumps to that moment."
      className="glass pointer-events-none relative mx-auto grid max-w-5xl select-none gap-3 rounded-[28px] p-3 text-left md:grid-cols-[1.4fr_1fr] md:gap-4"
    >
      {/* Player */}
      <div className="flex flex-col" aria-hidden>
        <div className="relative aspect-video overflow-hidden rounded-[20px] bg-zinc-900">
          {/*
            The player is 80px taller than the frame at the top and bottom. The
            video stays centred at full size, while YouTube's title bar, logo
            and "More videos" strip land in the cropped-off space.
          */}
          {Array.from({ length: SLOTS }, (_, slot) => (
            <div
              key={slot}
              ref={(el) => {
                hostRefs.current[slot] = el;
              }}
              className={`absolute inset-x-0 -bottom-20 -top-20 [&_iframe]:size-full ${
                shown === slot ? "z-10" : "z-0"
              }`}
            />
          ))}
          <Image
            src={`https://i.ytimg.com/vi/${VIDEO.id}/maxresdefault.jpg`}
            alt=""
            fill
            sizes="(min-width: 768px) 560px, 100vw"
            className={`z-20 object-cover transition-opacity duration-500 ${shown !== null ? "opacity-0" : "opacity-100"}`}
          />
        </div>
        <Timeline results={phase === "results" ? results : []} active={active} playhead={playhead} />
      </div>

      {/* Search */}
      <div className="flex flex-col p-1 md:py-2 md:pr-2" aria-hidden>
        <div
          ref={inputRef}
          className={`flex items-center gap-2 rounded-full border bg-white py-1.5 pl-4 pr-1.5 shadow-sm transition ${
            focused ? "border-ink/30 ring-2 ring-ink/15" : "border-black/5"
          }`}
        >
          <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="9" cy="9" r="5.5" />
            <path d="M13.5 13.5L17 17" strokeLinecap="round" />
          </svg>
          <span className="flex min-w-0 flex-1 items-center truncate text-sm">
            {query ? query : !focused && <span className="text-zinc-400">Describe a moment…</span>}
            {focused && <span className="animate-caret ml-px inline-block h-4 w-px bg-foreground" />}
          </span>
          <span
            ref={findRef}
            className={`rounded-full px-4 py-2 text-xs font-medium text-white transition ${
              phase === "searching" ? "bg-zinc-600" : "bg-foreground"
            }`}
          >
            {phase === "searching" ? "Finding…" : "Find"}
          </span>
        </div>

        <p className="mt-3 truncate px-1 text-[11px] text-zinc-500">
          Searching <span className="font-medium text-zinc-700">{VIDEO.title}</span>
        </p>

        <div className="mt-4 min-h-[300px] flex-1">
          {phase === "searching" && (
            <ul className="space-y-2">
              {[0, 1, 2].map((i) => (
                <li key={i} className="h-[84px] animate-pulse rounded-2xl bg-white/50" />
              ))}
            </ul>
          )}
          {phase === "results" && (
            <>
              <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                {results.length} {results.length === 1 ? "match" : "matches"}
              </p>
              <ul className="space-y-2">
                {results.map((r, i) => {
                  const isActive = active?.start === r.start;
                  return (
                    <li
                      key={r.start}
                      ref={(el) => {
                        resultRefs.current[i] = el;
                      }}
                      className={`animate-rise flex items-start gap-3 rounded-2xl border px-3 py-2.5 transition ${
                        isActive
                          ? "border-ink/30 bg-white shadow-sm"
                          : hover === i
                            ? "border-transparent bg-white"
                            : "border-transparent bg-white/55"
                      }`}
                      style={{ animationDelay: `${i * 90}ms` }}
                    >
                      <span
                        className={`mt-0.5 rounded-full px-2 py-1 font-mono text-[11px] text-white ${
                          isActive ? "bg-ink" : "bg-foreground"
                        }`}
                      >
                        {formatTime(r.start)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                          {r.chapter}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug">
                          &ldquo;{r.text}&rdquo;
                        </span>
                        <span className="mt-1.5 flex items-center gap-2">
                          <span className="h-1 flex-1 overflow-hidden rounded-full bg-black/5">
                            <span
                              className="block h-full rounded-full bg-linear-to-r from-ink-soft to-ink"
                              style={{ width: `${r.confidence}%` }}
                            />
                          </span>
                          <span className="text-[11px] text-zinc-500">{r.confidence}%</span>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>

      {/* Fake cursor */}
      {ripple && (
        <span
          key={ripple.key}
          aria-hidden
          className="animate-ripple absolute size-8 rounded-full bg-ink/25"
          style={{ left: ripple.x - 16, top: ripple.y - 16 }}
        />
      )}
      <span
        aria-hidden
        className={`absolute left-0 top-0 z-10 transition-[transform,opacity] duration-[800ms] ease-[cubic-bezier(0.65,0,0.35,1)] ${
          cursor.visible ? "opacity-100" : "opacity-0"
        }`}
        style={{ transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)` }}
      >
        <svg
          viewBox="0 0 24 24"
          className={`size-6 -translate-x-[3px] -translate-y-[2px] drop-shadow-[0_2px_4px_rgb(0_0_0/0.3)] transition-transform duration-150 ${
            cursor.pressed ? "scale-[0.82]" : "scale-100"
          }`}
        >
          <path
            d="M4 2.5l15 9.2-6.6 1.4 3.9 7.3-2.9 1.5-3.9-7.3L4.9 19z"
            fill="#121316"
            stroke="white"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </div>
  );
}

function Timeline({
  results,
  active,
  playhead,
}: {
  results: Result[];
  active: Result | null;
  playhead: number;
}) {
  const pct = (t: number) => `${Math.min(100, (t / VIDEO.durationSec) * 100)}%`;
  return (
    <div className="px-2 pb-1 pt-4">
      <div className="relative h-1.5 rounded-full bg-black/[0.07]">
        {active && (
          <span className="absolute inset-y-0 left-0 rounded-full bg-ink/30" style={{ width: pct(playhead) }} />
        )}
        {results.map((r) => (
          <span
            key={r.start}
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white transition-all ${
              active?.start === r.start ? "size-3.5 bg-ink" : "size-2.5 bg-foreground"
            }`}
            style={{ left: pct(r.start) }}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium text-zinc-700">{VIDEO.title}</span> · {VIDEO.credit}
        </span>
        <span className="font-mono">
          {active ? `${formatTime(playhead)} / ` : ""}
          {formatTime(VIDEO.durationSec)}
        </span>
      </div>
    </div>
  );
}
