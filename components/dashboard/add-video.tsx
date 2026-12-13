"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { LIMITS } from "@/lib/config";
import type { Video } from "@/lib/library-data";
import { limitReachedMessage } from "@/lib/limits";
import { addUpload, addYoutube, useLibrary, type Progress } from "@/components/dashboard/library";
import { AlertIcon, Spinner, UploadIcon, YoutubeIcon } from "@/components/dashboard/icons";

/* --- Adding a video --------------------------------------------------- */

export function NewVideoCard() {
  const { usage, now } = useLibrary();
  const [tab, setTab] = useState<"youtube" | "upload">("youtube");
  const full = usage.left === 0;

  return (
    <section aria-label="Add a video">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Add a video" className="tile flex rounded-full p-1 text-sm">
          {(
            [
              ["youtube", "YouTube link", <YoutubeIcon key="y" />],
              ["upload", "Upload a file", <UploadIcon key="u" />],
            ] as const
          ).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 font-medium transition ${
                tab === key ? "bg-ink text-white shadow-[0_8px_18px_-10px_rgb(60_90_160/0.7)]" : "text-muted hover:text-[#1f2a4d]"
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs font-light text-muted">
          {tab === "youtube"
            ? `Up to ${LIMITS.youtubeMaxMinutes} minutes`
            : `${LIMITS.uploadFormats.join(", ")} · up to ${LIMITS.uploadMaxMinutes} min · ${LIMITS.uploadMaxMb} MB`}
        </p>
      </div>

      <div className="mt-4">
        {full ? (
          <div className="flex items-start gap-3 rounded-[24px] bg-peach px-5 py-6 text-sm">
            <AlertIcon className="mt-0.5 size-4 text-[#e5675a]" />
            <div>
              <p className="font-medium">Daily limit reached</p>
              <p className="mt-1 font-light text-[#7a5a5a]">
                {limitReachedMessage(usage, now)} You can still search the videos you&apos;ve already added.
              </p>
            </div>
          </div>
        ) : tab === "youtube" ? (
          <YoutubeForm />
        ) : (
          <UploadDropzone />
        )}
      </div>
    </section>
  );
}

function YoutubeForm() {
  const { usage } = useLibrary();
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = addYoutube(url);
    if (result.ok) router.push(`/app/v/${result.id}`);
    else setError(result.error);
  }

  return (
    <form onSubmit={submit} className="tile rounded-[28px] p-4 md:p-6">
      <label htmlFor="youtube-url" className="sr-only">
        YouTube link
      </label>
      <div
        className={`flex items-center gap-2 rounded-full border-2 bg-mist py-1.5 pl-4 pr-1.5 text-foreground shadow-[0_14px_30px_-20px_rgb(60_90_160/0.5)] transition focus-within:ring-4 focus-within:ring-ink/15 ${
          error ? "border-red-300" : "border-transparent"
        }`}
      >
        <YoutubeIcon className="size-4 text-ink/70" />
        <input
          id="youtube-url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError(null);
          }}
          placeholder="Paste a YouTube link, like https://youtu.be/…"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-zinc-400"
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="submit"
          disabled={!url.trim()}
          className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          Add video
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 flex items-start gap-2 px-2 text-sm text-red-600">
          <AlertIcon className="mt-0.5" />
          {error}
        </p>
      ) : (
        <p className="mt-3 px-2 text-xs font-light text-muted">
          Uses 1 of the {usage.left} {usage.left === 1 ? "video" : "videos"} you have left today. Adding a video
          that&apos;s already in your library is free.
        </p>
      )}
    </form>
  );
}

function UploadDropzone() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    setBusy(true);
    const result = await addUpload(file);
    setBusy(false);
    if (result.ok) router.push(`/app/v/${result.id}`);
    else setError(result.error);
  }

  return (
    <div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handle(e.dataTransfer.files[0]);
        }}
        className={`flex cursor-pointer flex-col items-center rounded-[24px] border-2 border-dashed px-6 py-10 text-center transition ${
          dragging ? "border-ink bg-tint" : "border-[#d3dbea] bg-white/70 hover:border-ink-soft"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          className="sr-only"
          onChange={(e) => {
            void handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <span className="grid size-12 place-items-center rounded-full bg-ink shadow-[0_10px_20px_-10px_rgb(60_90_160/0.7)]">
          {busy ? <Spinner className="size-5 text-white" /> : <UploadIcon className="size-5 text-white" />}
        </span>
        <p className="mt-4 text-sm font-medium">
          {busy ? "Checking your file…" : dragging ? "Drop to upload" : "Drop a video here, or choose a file"}
        </p>
        <p className="mt-1 max-w-sm text-xs font-light text-muted">
          Files are deleted as soon as they&apos;re indexed. You can replay one while this tab stays open.
        </p>
      </label>
      {error && (
        <p role="alert" className="mt-3 flex items-start gap-2 px-2 text-sm text-red-600">
          <AlertIcon className="mt-0.5" />
          {error}
        </p>
      )}
    </div>
  );
}

export function progressLabel(progress: Progress | undefined, video: Video) {
  if (progress?.stage === "uploading") return `Uploading ${progress.pct}%`;
  if (progress?.stage === "checking") return "Checking the video…";
  if (video.status === "indexing" || progress?.stage === "indexing")
    return video.source === "upload" ? "Watching the video…" : "Reading the transcript…";
  return "Waiting…";
}
