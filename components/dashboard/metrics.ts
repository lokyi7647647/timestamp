import type { Search, Video } from "@/lib/library-data";
import type { Metric, Trend } from "@/components/dashboard/iso-scene";

type Stats = { searches: number; moments: number; minutes: number; best: number };

function statsFor(video: Video, searches: Search[]): Stats {
  const own = searches.filter((s) => s.videoId === video.id && !s.sample);
  const all = searches.filter((s) => s.videoId === video.id);
  return {
    searches: all.length,
    moments: all.reduce((n, s) => n + s.results.length, 0),
    minutes: video.durationSec ? Math.max(1, Math.round(video.durationSec / 60)) : 0,
    // Sample placeholders have no real confidence, so they don't count here.
    best: Math.max(0, ...own.flatMap((s) => s.results.map((r) => r.confidence))),
  };
}

/** Above or below the library average, ignoring near-ties. */
function trend(value: number, all: number[]): Trend {
  if (all.length < 2) return null;
  const avg = all.reduce((a, b) => a + b, 0) / all.length;
  if (value > avg * 1.05) return "up";
  if (value < avg * 0.95) return "down";
  return null;
}

/**
 * One video's numbers as blocks, scaled against the whole library so heights
 * compare across videos. Arrows mark above or below the library average.
 */
export function videoMetrics(videos: Video[], searches: Search[], selected: Video | null): Metric[] {
  const stats = new Map(videos.map((v) => [v.id, statsFor(v, searches)]));
  const metric = (label: string, key: keyof Stats, suffix?: string): Metric => {
    const all = [...stats.values()].map((s) => s[key]);
    const value = selected ? (stats.get(selected.id)?.[key] ?? 0) : 0;
    return { label, value, max: Math.max(1, ...all), trend: selected ? trend(value, all) : null, suffix };
  };
  return [
    metric("Searches", "searches"),
    metric("Minutes", "minutes"),
    metric("Best match", "best", "%"),
    metric("Moments", "moments"),
  ];
}

/** The video worked on most recently: the newest of when it was added and when it was last searched. */
export function latestVideo(videos: Video[], searches: Search[]): Video | null {
  const lastUsed = (v: Video) =>
    Math.max(v.createdAt, ...searches.filter((s) => s.videoId === v.id).map((s) => s.createdAt));
  return [...videos].sort((a, b) => lastUsed(b) - lastUsed(a))[0] ?? null;
}
