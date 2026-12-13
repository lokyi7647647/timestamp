"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { formatBytes, formatDuration, formatTime, timeAgo } from "@/lib/format";
import { DEFAULT_SUGGESTIONS, type Match, type Search, type Video } from "@/lib/library-data";
import { attachFile, deleteVideo, runSearch, useLibrary, type Progress } from "@/components/dashboard/library";
import { progressLabel } from "@/components/dashboard/add-video";
import { HeroBlocks, type HeroBlocksHandle } from "@/components/dashboard/hero-blocks";
import { videoMetrics } from "@/components/dashboard/metrics";
import { LocalVideoPlayer, YoutubePlayer, type PlayerHandle } from "@/components/dashboard/players";
import {
  AlertIcon,
  EyeIcon,
  FilmIcon,
  HistoryIcon,
  SearchIcon,
  SpeechIcon,
  Spinner,
  TrashIcon,
  UploadIcon,
  YoutubeIcon,
} from "@/components/dashboard/icons";

export function VideoView() {
  const { id } = useParams<{ id: string }>();
  const { videos } = useLibrary();
  const video = videos.find((v) => v.id === id);

  if (!video) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <FilmIcon className="mx-auto size-9 text-muted" />
        <h1 className="mt-5 text-2xl font-bold tracking-[-0.03em]">Video not found</h1>
        <p className="mt-2 text-sm font-light text-muted">It isn&apos;t in your library. It may have been deleted.</p>
        <Link
          href="/app"
          className="mt-6 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white hover:bg-ink/90"
        >
          Open your latest video
        </Link>
      </div>
    );
  }
  return <VideoWorkspace key={video.id} video={video} />;
}

function VideoWorkspace({ video }: { video: Video }) {
  const { videos, searches, progress, localFiles, now } = useLibrary();
  const router = useRouter();
  const playerRef = useRef<PlayerHandle>(null);
  const heroRef = useRef<HeroBlocksHandle>(null);

  const history = searches.filter((s) => s.videoId === video.id).sort((a, b) => b.createdAt - a.createdAt);
  // Results are saved, so the latest search shows again when the page reopens.
  const [selectedId, setSelectedId] = useState<string | null>(history[0]?.id ?? null);
  const selected = history.find((s) => s.id === selectedId) ?? null;
  const [query, setQuery] = useState(selected?.query ?? "");
  const [searching, setSearching] = useState(false);
  const [activeStart, setActiveStart] = useState<number | null>(null);

  const localFile = localFiles[video.id];
  const hasPlayer = video.status !== "failed" && (video.source === "youtube" || !!localFile);
  const ready = video.status === "ready";

  async function search(text: string) {
    const q = text.trim();
    if (!q || searching || !ready) return;
    setQuery(q);
    setSearching(true);
    setActiveStart(null);
    const result = await runSearch(video.id, q);
    setSearching(false);
    setSelectedId(result.id);
  }

  function jump(match: Match) {
    setActiveStart(match.start);
    playerRef.current?.seek(match.start);
  }

  function remove() {
    if (!window.confirm(`Delete “${video.title}” and its searches?`)) return;
    router.push("/app");
    deleteVideo(video.id);
  }

  return (
    <div>
      <header className="hero-card relative overflow-hidden rounded-[24px] md:rounded-[30px]">
        <div className="grid md:min-h-[290px] md:grid-cols-[1.3fr_1fr]">
          <div className="relative z-10 min-w-0 px-6 pb-8 pt-6 md:px-9 md:pb-10 md:pt-8">
            <p className="pr-12 text-[11px] uppercase tracking-[0.16em] text-white/75 md:pr-0">
              {video.source === "youtube" ? "YouTube video" : "Uploaded video"}
            </p>
            <h1 key={video.id} className="animate-slide-in mt-6 line-clamp-3 text-[34px] font-bold leading-[1.04] tracking-[-0.035em] [text-shadow:0_2px_18px_rgb(30_50_120/0.25)] md:text-[50px]">
              {video.title}
            </h1>
            <VideoMeta video={video} now={now} />
          </div>
          {/* This video's numbers, beside blocks rising out of the card. */}
          {/*
            Sized by the card both ways, so the tallest cube's number always fits
            below the card's top edge; kept in from the right, clear of the delete button.
          */}
          <div className="relative hidden [container-type:size] md:block">
            <HeroBlocks
              ref={heroRef}
              metrics={videoMetrics(videos, searches, video).slice(0, 3)}
              className="absolute bottom-0 right-12 w-[min(calc(100cqw-3rem),480px,141cqh)]"
            />
          </div>
        </div>
        {/* Out of the way in the card's corner, so it can't be hit while reading the title. */}
        <button
          type="button"
          onClick={remove}
          title="Delete this video"
          className="group absolute right-4 top-4 z-20 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3 text-sm font-light text-white ring-1 ring-white/35 backdrop-blur-md transition hover:bg-white hover:text-red-600 hover:ring-transparent md:right-5 md:top-5"
        >
          <TrashIcon />
          <span className="sr-only">Delete this video</span>
          <span aria-hidden className="hidden group-hover:inline group-focus-visible:inline">Delete</span>
        </button>
      </header>

      {/* On phones: player, search, earlier searches. On desktop the search sits beside the other two. */}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:[grid-template-areas:'player_search'_'history_search']">
        <div className="lg:[grid-area:player]">
          <div className="tile rounded-[26px] p-2">
            {video.status === "failed" ? (
              <FailedPanel video={video} onRemove={remove} />
            ) : video.source === "youtube" && video.youtubeId ? (
              // Loaded once the cubes have grown, so the two don't compete for the same frames.
              <YoutubePlayer ref={playerRef} videoId={video.youtubeId} startAfter={() => heroRef.current?.grown() ?? Promise.resolve()} />
            ) : localFile ? (
              <LocalVideoPlayer ref={playerRef} src={localFile} />
            ) : (
              <MissingFilePanel video={video} />
            )}
            {video.status !== "failed" && video.durationSec !== null && (
              <Timeline
                durationSec={video.durationSec}
                results={selected && !searching ? selected.results : []}
                activeStart={activeStart}
                playerRef={hasPlayer ? playerRef : null}
                onJump={jump}
              />
            )}
          </div>
        </div>

        {history.length > 0 && (
          <div className="order-last lg:order-none lg:[grid-area:history]">
            <SearchHistory
              history={history}
              selectedId={searching ? null : selectedId}
              now={now}
              onSelect={(s) => {
                setSelectedId(s.id);
                setQuery(s.query);
                setActiveStart(null);
              }}
            />
          </div>
        )}

        <div className="lg:[grid-area:search]">
          {ready ? (
            <>
              <SearchBox query={query} onChange={setQuery} onSubmit={search} searching={searching} />
              <div className="mt-5">
                {searching ? (
                  <ResultsSkeleton />
                ) : selected ? (
                  <Results
                    search={selected}
                    activeStart={activeStart}
                    canPlay={hasPlayer}
                    onJump={jump}
                  />
                ) : (
                  <Suggestions items={video.suggestions ?? DEFAULT_SUGGESTIONS} onPick={search} />
                )}
              </div>
            </>
          ) : video.status === "failed" ? null : (
            <ProcessingCard video={video} progress={progress[video.id]} />
          )}
        </div>
      </div>
    </div>
  );
}

/* --- Header ------------------------------------------------------------ */

function VideoMeta({ video, now }: { video: Video; now: number }) {
  const items = [
    video.source === "youtube" ? (
      <a
        key="src"
        href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 underline-offset-2 hover:text-white hover:underline"
      >
        <YoutubeIcon className="size-3.5" />
        YouTube
      </a>
    ) : (
      <span key="src" className="inline-flex items-center gap-1.5">
        <UploadIcon className="size-3.5" />
        {video.fileName}
        {video.fileSizeBytes ? ` · ${formatBytes(video.fileSizeBytes)}` : ""}
      </span>
    ),
    video.durationSec !== null && <span key="len">{formatDuration(video.durationSec)}</span>,
    <span key="added">Added {timeAgo(video.createdAt, now)}</span>,
    video.status === "ready" && video.indexMethod && (
      <span key="index" className="inline-flex items-center gap-1.5">
        {video.indexMethod === "transcript" ? <SpeechIcon /> : <EyeIcon />}
        {video.indexMethod === "transcript" ? "Indexed from captions" : "Indexed by watching the video"}
      </span>
    ),
  ].filter(Boolean);

  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-light text-white/85">
      {items.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-2">
          {i > 0 && <span aria-hidden>·</span>}
          {item}
        </span>
      ))}
    </p>
  );
}

/* --- Player column ------------------------------------------------------ */

function Timeline({
  durationSec,
  results,
  activeStart,
  playerRef,
  onJump,
}: {
  durationSec: number;
  results: Match[];
  activeStart: number | null;
  playerRef: RefObject<PlayerHandle | null> | null;
  onJump(match: Match): void;
}) {
  const [time, setTime] = useState<number | null>(null);
  useEffect(() => {
    if (!playerRef) return;
    const id = setInterval(() => setTime(playerRef.current?.getTime() ?? null), 250);
    return () => clearInterval(id);
  }, [playerRef]);

  const pct = (t: number) => `${Math.min(100, (t / durationSec) * 100)}%`;
  return (
    <div className="px-3 pb-2 pt-4">
      <div className="relative h-1.5 rounded-full bg-[#e4e9f2]">
        {time !== null && (
          <span className="absolute inset-y-0 left-0 rounded-full bg-ink-soft" style={{ width: pct(time) }} />
        )}
        {results.map((r) => (
          <button
            key={r.start}
            type="button"
            onClick={() => onJump(r)}
            title={`Jump to ${formatTime(r.start)}`}
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white transition-all hover:scale-125 ${
              activeStart === r.start ? "size-4 bg-accent" : "size-3 bg-ink"
            }`}
            style={{ left: pct(r.start) }}
          />
        ))}
      </div>
      <div className="mt-2.5 flex justify-between text-[11px] font-light tabular-nums text-muted">
        <span>{time !== null ? formatTime(time) : "0:00"}</span>
        <span>{formatTime(durationSec)}</span>
      </div>
    </div>
  );
}

function MissingFilePanel({ video }: { video: Video }) {
  return (
    <div className="flex aspect-video flex-col items-center justify-center rounded-[20px] bg-white px-6 text-center">
      <FilmIcon className="size-9 text-ink" />
      <p className="mt-4 font-medium">Open {video.fileName} to replay it here</p>
      <p className="mt-1.5 max-w-sm text-sm font-light text-muted">
        Uploads are deleted once they&apos;re indexed, so the file isn&apos;t kept after the page closes. Your
        searches and results are still saved.
      </p>
      <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition hover:bg-ink/90">
        <UploadIcon />
        Open file
        <input
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) attachFile(video.id, file);
          }}
        />
      </label>
    </div>
  );
}

function FailedPanel({ video, onRemove }: { video: Video; onRemove(): void }) {
  return (
    <div className="flex aspect-video flex-col items-center justify-center rounded-[20px] bg-white px-6 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-red-50 text-red-600">
        <AlertIcon className="size-5" />
      </span>
      <p className="mt-4 font-medium">We couldn&apos;t add this video</p>
      <p className="mt-1.5 max-w-md text-sm font-light text-muted">{video.error}</p>
      <p className="mt-1 text-xs font-light text-muted">It didn&apos;t count toward your daily limit.</p>
      <div className="mt-5 flex gap-2">
        <Link
          href="/app/new"
          className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition hover:bg-ink/90"
        >
          Try another video
        </Link>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-full px-5 py-2.5 text-sm font-medium ring-1 ring-[#d3dbea] transition hover:bg-mist"
        >
          Remove
        </button>
      </div>
    </div>
  );
}

function SearchHistory({
  history,
  selectedId,
  now,
  onSelect,
}: {
  history: Search[];
  selectedId: string | null;
  now: number;
  onSelect(search: Search): void;
}) {
  return (
    <section>
      <h2 className="flex items-center gap-2 px-1 text-xs font-normal uppercase tracking-[0.14em] text-muted">
        <HistoryIcon className="size-3.5" />
        Earlier searches
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {history.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSelect(s)}
              title={timeAgo(s.createdAt, now)}
              className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm transition ${
                s.id === selectedId
                  ? "bg-accent text-white shadow-[0_10px_20px_-10px_rgb(255_120_105/0.8)]"
                  : "bg-white font-light text-[#3b4766] shadow-[0_6px_16px_-12px_rgb(70_90_140/0.5)] hover:bg-tint"
              }`}
            >
              {s.query}
              <span className={`rounded-full px-1.5 text-[11px] ${s.id === selectedId ? "bg-white/25 text-white" : "bg-tint text-ink"}`}>
                {s.results.length}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* --- Search column ------------------------------------------------------ */

function SearchBox({
  query,
  onChange,
  onSubmit,
  searching,
}: {
  query: string;
  onChange(value: string): void;
  onSubmit(value: string): void;
  searching: boolean;
}) {
  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(query);
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="moment" className="px-1 text-lg font-bold tracking-[-0.03em]">
        Describe the moment
      </label>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-foreground shadow-[0_12px_30px_-20px_rgb(70_90_140/0.4)] ring-1 ring-white transition focus-within:ring-4 focus-within:ring-ink/15">
        <SearchIcon className="size-4 text-ink/70" />
        <input
          id="moment"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. when they explain the main idea"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-zinc-400"
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={!query.trim() || searching}
          className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          {searching ? "Finding…" : "Find"}
        </button>
      </div>
    </form>
  );
}

function Suggestions({ items, onPick }: { items: string[]; onPick(query: string): void }) {
  return (
    <div className="rounded-[24px] bg-peach px-5 py-6">
      <p className="text-sm font-medium">Describe it the way you&apos;d say it</p>
      <p className="mt-1 text-sm font-light text-[#7a5a5a]">You&apos;ll get every matching timestamp, with a confidence score. Try:</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {items.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => onPick(q)}
              className="rounded-full bg-white px-3.5 py-1.5 text-sm font-light text-[#3b4766] shadow-[0_8px_18px_-12px_rgb(230_110_95/0.6)] transition hover:bg-ink hover:text-white"
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <ul className="space-y-2.5" aria-label="Searching">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-[104px] animate-pulse rounded-[22px] bg-white/70" />
      ))}
    </ul>
  );
}

function Results({
  search,
  activeStart,
  canPlay,
  onJump,
}: {
  search: Search;
  activeStart: number | null;
  canPlay: boolean;
  onJump(match: Match): void;
}) {
  const n = search.results.length;
  if (n === 0) {
    return (
      <div className="tile rounded-[22px] px-5 py-8 text-center">
        <p className="font-medium">No moments matched “{search.query}”</p>
        <p className="mx-auto mt-1.5 max-w-xs text-sm font-light text-muted">
          Try describing it differently, or use words you&apos;d expect someone to say.
        </p>
      </div>
    );
  }
  return (
    <div>
      <p className="px-1 text-[11px] uppercase tracking-[0.16em] text-muted">
        {n} {n === 1 ? "match" : "matches"} for “{search.query}”
      </p>
      {search.sample && (
        <p className="mt-3 rounded-2xl bg-peach-soft px-3.5 py-2.5 text-xs font-light text-[#b24f45] ring-1 ring-peach">
          Sample results: AI search isn&apos;t connected yet, so these timestamps are placeholders.
        </p>
      )}
      {!canPlay && (
        <p className="mt-3 rounded-2xl bg-white px-3.5 py-2.5 text-xs font-light text-muted">
          Open the file on the left to replay these moments.
        </p>
      )}
      <ul className="mt-3 space-y-2.5">
        {search.results.map((r, i) => (
          <li key={r.start} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
            <ResultCard
              match={r}
              quoted={r.kind === "speech" && !search.sample}
              active={activeStart === r.start}
              onClick={() => onJump(r)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultCard({
  match,
  quoted,
  active,
  onClick,
}: {
  match: Match;
  /** Speech is shown as a quote; what's on screen is described. */
  quoted: boolean;
  active: boolean;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-3 rounded-[22px] px-3.5 py-3 text-left transition ${
        active
          ? "bg-peach shadow-[0_18px_34px_-20px_rgb(230_110_95/0.55)] ring-1 ring-[#ffc9c1]"
          : "bg-white shadow-[0_12px_30px_-22px_rgb(70_90_140/0.45)] hover:bg-tint"
      }`}
    >
      <span
        className={`mt-0.5 rounded-full px-2.5 py-1 text-[11px] font-medium tabular-nums ${active ? "bg-accent text-white" : "bg-tint text-ink"}`}
      >
        {formatTime(match.start)}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] ${active ? "text-[#c0645a]" : "text-muted"}`}>
          {match.kind === "visual" ? <EyeIcon className="size-3" /> : <SpeechIcon className="size-3" />}
          {match.label}
        </span>
        <span className="mt-1 line-clamp-3 block text-[13.5px] font-light leading-snug">
          {quoted ? <>&ldquo;{match.text}&rdquo;</> : match.text}
        </span>
        <span className="mt-2 flex items-center gap-2">
          <span className={`h-1.5 flex-1 overflow-hidden rounded-full ${active ? "bg-white/70" : "bg-[#e4e9f2]"}`}>
            <span
              className="block h-full rounded-full bg-gradient-to-r from-ink-soft to-ink"
              style={{ width: `${match.confidence}%` }}
            />
          </span>
          <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${active ? "bg-white text-accent" : "bg-peach-soft text-[#e5675a]"}`}>{match.confidence}%</span>
        </span>
      </span>
    </button>
  );
}

function ProcessingCard({ video, progress }: { video: Video; progress: Progress | undefined }) {
  const steps =
    video.source === "upload"
      ? ["Upload the file", "Watch the video", "Ready to search"]
      : ["Check the video", "Read the transcript", "Ready to search"];
  const current = video.status === "indexing" ? 1 : 0;
  const pct = progress?.stage === "uploading" ? progress.pct : null;

  return (
    <div className="tile rounded-[26px] p-6">
      <div className="flex items-center gap-3">
        <Spinner className="size-5 text-ink" />
        <p className="font-medium">{progressLabel(progress, video)}</p>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#e4e9f2]">
        {pct !== null ? (
          <div className="h-full rounded-full bg-ink transition-[width] duration-200" style={{ width: `${pct}%` }} />
        ) : (
          <div className="animate-indeterminate h-full w-1/3 rounded-full bg-ink" />
        )}
      </div>
      <ol className="mt-6 space-y-3 text-sm">
        {steps.map((step, i) => (
          <li key={step} className="flex items-center gap-3">
            <span
              className={`grid size-5 place-items-center rounded-full text-[11px] font-medium ${
                i < current ? "bg-ink text-white" : i === current ? "bg-tint text-ink" : "bg-white text-muted"
              }`}
            >
              {i < current ? "✓" : i + 1}
            </span>
            <span className={i <= current ? "" : "text-muted"}>{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs font-light text-muted">
        {video.source === "upload"
          ? "Keep this tab open until the upload finishes. You can browse your other videos meanwhile."
          : "This usually takes a few seconds. You can start watching while it runs."}
      </p>
    </div>
  );
}
