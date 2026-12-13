"use client";

/**
 * The user's video library, kept in this browser's localStorage. Stands in
 * for the database, the server actions and the indexing jobs: adding a video
 * walks it through the same states the real app will (pending → indexing →
 * ready, or failed), with timers in place of the real work.
 *
 * The state lives outside React so work in progress carries on while the
 * user moves between pages. Components read it with useLibrary(), which
 * renders only in the browser: wrap them in <Suspense>.
 */
import { use, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { browser } from "react-dom";
import {
  DEMO_YOUTUBE_ID,
  demoTranscriptSegments,
  searchVideo,
  seedLibrary,
  type Search,
  type Video,
} from "@/lib/library-data";
import {
  checkUploadDuration,
  checkUploadFile,
  checkYoutubeDuration,
  limitReachedMessage,
  usageToday,
} from "@/lib/limits";
import { parseYouTubeId } from "@/lib/youtube";
import { probeYouTubeVideo } from "@/lib/youtube-player";

const STORAGE_KEY = "clipfinder:library:v1";

type Stored = { version: 1; videos: Video[]; searches: Search[] };

export type Progress =
  | { stage: "checking" }
  | { stage: "uploading"; pct: number }
  | { stage: "indexing" };

export type AddResult = { ok: true; id: string } | { ok: false; error: string };

type Snapshot = {
  videos: Video[];
  searches: Search[];
  progress: Record<string, Progress>;
  /** Object URLs of files uploaded in this tab, by video ID. Lost on refresh. */
  localFiles: Record<string, string>;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function newId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 10);
}

function fresh(): Stored {
  return { version: 1, ...seedLibrary(Date.now()) };
}

function load(): Stored {
  let stored: Stored | null = null;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (parsed?.version === 1) stored = parsed;
  } catch {
    // Unreadable data: start over.
  }
  if (!stored) return fresh();
  // An upload can't resume after the page closes: the file is gone.
  return {
    ...stored,
    videos: stored.videos.map((v) =>
      v.source === "upload" && (v.status === "pending" || v.status === "indexing")
        ? { ...v, status: "failed", error: "The upload was interrupted because the page was closed. Upload the file again." }
        : v,
    ),
  };
}

/* --- Store ---------------------------------------------------------------- */

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): Snapshot {
  if (!snapshot) {
    const { videos, searches } = load();
    snapshot = { videos, searches, progress: {}, localFiles: {} };
    // Pick up YouTube videos that were still being checked when the page closed.
    for (const v of videos) {
      if (v.source === "youtube" && v.youtubeId && (v.status === "pending" || v.status === "indexing")) {
        setTimeout(() => void indexYoutube(v.id, v.youtubeId!), 0);
      }
    }
  }
  return snapshot;
}

function update(change: (s: Snapshot) => Partial<Snapshot>) {
  const prev = getSnapshot();
  snapshot = { ...prev, ...change(prev) };
  if (snapshot.videos !== prev.videos || snapshot.searches !== prev.searches) {
    const stored: Stored = { version: 1, videos: snapshot.videos, searches: snapshot.searches };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function updateVideo(id: string, patch: Partial<Video>) {
  update((s) => ({ videos: s.videos.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
}

function setStage(id: string, next: Progress | null) {
  update((s) => {
    const progress = { ...s.progress };
    if (next) progress[id] = next;
    else delete progress[id];
    return { progress };
  });
}

function fail(id: string, error: string, patch: Partial<Video> = {}) {
  updateVideo(id, { ...patch, status: "failed", error });
  setStage(id, null);
}

function readDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement("video");
    const done = (value: number | null) => {
      clearTimeout(timer);
      el.removeAttribute("src");
      resolve(value);
    };
    const timer = setTimeout(() => done(null), 10000);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      if (Number.isFinite(el.duration)) return done(el.duration);
      // Some WebM files (screen recordings, for one) don't store their length.
      // Seeking past the end makes the browser work it out.
      el.ondurationchange = () => {
        if (Number.isFinite(el.duration)) done(el.duration);
      };
      el.currentTime = Number.MAX_SAFE_INTEGER;
    };
    el.onerror = () => done(null);
    el.src = url;
  });
}

/* --- Indexing (simulated) ------------------------------------------------- */

/** Check the video, then "index" its transcript. */
async function indexYoutube(id: string, youtubeId: string) {
  setStage(id, { stage: "checking" });
  const meta = await probeYouTubeVideo(youtubeId);
  if (!meta) {
    fail(id, "We couldn't open this video. It may be private, removed, or blocked from playing outside YouTube.");
    return;
  }
  const details = { title: meta.title ?? "Untitled YouTube video", durationSec: meta.durationSec };
  const tooLong = meta.durationSec ? checkYoutubeDuration(meta.durationSec) : null;
  if (tooLong) {
    fail(id, tooLong, details);
    return;
  }
  updateVideo(id, { ...details, status: "indexing" });
  setStage(id, { stage: "indexing" });
  await wait(2600);
  updateVideo(id, {
    status: "ready",
    indexMethod: "transcript",
    segments: youtubeId === DEMO_YOUTUBE_ID ? demoTranscriptSegments() : [],
  });
  setStage(id, null);
}

/** Pretend to upload (about 1.5 s plus 1 s per 100 MB), then "watch" the video. */
async function indexUpload(id: string, sizeBytes: number) {
  const steps = 20;
  const stepMs = (1500 + (sizeBytes / (100 * 1024 * 1024)) * 1000) / steps;
  for (let i = 0; i <= steps; i++) {
    setStage(id, { stage: "uploading", pct: Math.round((i / steps) * 100) });
    await wait(stepMs);
  }
  updateVideo(id, { status: "indexing" });
  setStage(id, { stage: "indexing" });
  await wait(3200);
  updateVideo(id, { status: "ready", indexMethod: "vision" });
  setStage(id, null);
}

/* --- Actions -------------------------------------------------------------- */

export function addYoutube(input: string): AddResult {
  const youtubeId = parseYouTubeId(input);
  if (!youtubeId) return { ok: false, error: "That doesn't look like a YouTube link. Paste the address of a single video." };

  const { videos } = getSnapshot();
  const existing = videos.find((v) => v.youtubeId === youtubeId && v.status !== "failed");
  if (existing) return { ok: true, id: existing.id };

  const now = Date.now();
  const usage = usageToday(videos, now);
  if (usage.left === 0) return { ok: false, error: limitReachedMessage(usage, now) };

  const id = newId();
  const video: Video = {
    id,
    source: "youtube",
    youtubeId,
    title: "YouTube video",
    durationSec: null,
    status: "pending",
    createdAt: now,
    segments: [],
  };
  update((s) => ({ videos: [video, ...s.videos] }));
  void indexYoutube(id, youtubeId);
  return { ok: true, id };
}

export async function addUpload(file: File): Promise<AddResult> {
  const badFile = checkUploadFile(file);
  if (badFile) return { ok: false, error: badFile };

  const url = URL.createObjectURL(file);
  const durationSec = await readDuration(url);
  const now = Date.now();
  const usage = usageToday(getSnapshot().videos, now);
  const problem =
    durationSec === null
      ? "We couldn't read that video. Try an MP4, MOV or WebM file that plays on this computer."
      : (checkUploadDuration(durationSec) ?? (usage.left === 0 ? limitReachedMessage(usage, now) : null));
  if (problem) {
    URL.revokeObjectURL(url);
    return { ok: false, error: problem };
  }

  const id = newId();
  const video: Video = {
    id,
    source: "upload",
    fileName: file.name,
    fileSizeBytes: file.size,
    title: file.name.replace(/\.[^.]+$/, ""),
    durationSec,
    status: "pending",
    createdAt: now,
    segments: [],
  };
  update((s) => ({ videos: [video, ...s.videos], localFiles: { ...s.localFiles, [id]: url } }));
  void indexUpload(id, file.size);
  return { ok: true, id };
}

export async function runSearch(videoId: string, query: string): Promise<Search> {
  await wait(700 + Math.random() * 500);
  const video = getSnapshot().videos.find((v) => v.id === videoId);
  if (!video) throw new Error("Video not found");
  const search: Search = { id: newId(), videoId, query, createdAt: Date.now(), ...searchVideo(video, query) };
  update((s) => ({ searches: [search, ...s.searches] }));
  return search;
}

/** Re-open an uploaded file after a refresh, so its moments can be replayed. */
export function attachFile(videoId: string, file: File) {
  const url = URL.createObjectURL(file);
  update((s) => {
    if (s.localFiles[videoId]) URL.revokeObjectURL(s.localFiles[videoId]);
    return { localFiles: { ...s.localFiles, [videoId]: url } };
  });
}

export function deleteVideo(videoId: string) {
  update((s) => {
    const localFiles = { ...s.localFiles };
    if (localFiles[videoId]) URL.revokeObjectURL(localFiles[videoId]);
    delete localFiles[videoId];
    return {
      videos: s.videos.filter((v) => v.id !== videoId),
      searches: s.searches.filter((x) => x.videoId !== videoId),
      localFiles,
    };
  });
}

export function resetDemo() {
  update((s) => {
    Object.values(s.localFiles).forEach((url) => URL.revokeObjectURL(url));
    const { videos, searches } = fresh();
    return { videos, searches, progress: {}, localFiles: {} };
  });
}

/* --- Hook ----------------------------------------------------------------- */

/** The library, plus the clock its "time ago" labels and daily limit use. Browser only. */
export function useLibrary() {
  use(browser("The video library is stored in this browser's localStorage."));
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const usage = useMemo(() => usageToday(state.videos, now), [state.videos, now]);
  return { ...state, usage, now };
}
