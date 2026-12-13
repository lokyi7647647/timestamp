import { LIMITS } from "@/lib/config";
import { formatBytes, formatDuration } from "@/lib/format";
import type { Video } from "@/lib/library-data";

const DAY = 24 * 60 * 60 * 1000;

const UPLOAD_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm"]);
const UPLOAD_EXTENSIONS = /\.(mp4|mov|webm)$/i;

export type Usage = {
  used: number;
  limit: number;
  left: number;
  /** When the oldest counted video stops counting, if the limit is reached. */
  nextFreeAt: number | null;
};

/** Videos added in the last 24 hours. Failed ones don't count. */
export function usageToday(videos: Video[], now: number): Usage {
  const counted = videos
    .filter((v) => v.status !== "failed" && now - v.createdAt < DAY)
    .map((v) => v.createdAt)
    .sort((a, b) => a - b);
  const limit = LIMITS.videosPerDay;
  const left = Math.max(0, limit - counted.length);
  return { used: counted.length, limit, left, nextFreeAt: left === 0 ? counted[0] + DAY : null };
}

export function limitReachedMessage(usage: Usage, now: number) {
  const wait = usage.nextFreeAt ? formatDuration(Math.max(60, (usage.nextFreeAt - now) / 1000)) : "a while";
  return `You've added ${usage.limit} videos today, the daily limit. You can add another in ${wait}.`;
}

/** Type and size, checked before the file is read. */
export function checkUploadFile(file: { name: string; type: string; size: number }): string | null {
  if (!UPLOAD_TYPES.has(file.type) && !UPLOAD_EXTENSIONS.test(file.name)) {
    return `That file type isn't supported. Upload ${LIMITS.uploadFormats.join(", ").replace(/, (\w+)$/, " or $1")}.`;
  }
  if (file.size > LIMITS.uploadMaxMb * 1024 * 1024) {
    return `That file is ${formatBytes(file.size)}. Uploads can be up to ${LIMITS.uploadMaxMb} MB.`;
  }
  return null;
}

export function checkUploadDuration(sec: number): string | null {
  return sec > LIMITS.uploadMaxMinutes * 60
    ? `That video is ${formatDuration(sec)} long. Uploads can be up to ${LIMITS.uploadMaxMinutes} minutes.`
    : null;
}

export function checkYoutubeDuration(sec: number): string | null {
  return sec > LIMITS.youtubeMaxMinutes * 60
    ? `This video is ${formatDuration(sec)} long. YouTube videos can be up to ${LIMITS.youtubeMaxMinutes} minutes.`
    : null;
}
