/**
 * Hard-coded stand-ins for the database and the AI. The shapes follow the
 * planned tables (videos, video_segments, searches) so the real backend can
 * replace this file without the UI changing.
 */
import { DEMO_CHAPTERS, DEMO_TRANSCRIPT } from "@/lib/demo-transcript";
import { rankByKeywords } from "@/lib/mock-search";

export type VideoSource = "youtube" | "upload";
export type VideoStatus = "pending" | "indexing" | "ready" | "failed";
export type SegmentKind = "speech" | "visual";

export type Segment = {
  start: number;
  end: number;
  kind: SegmentKind;
  text: string;
  /** Chapter or section the segment belongs to, when known. */
  label?: string;
};

export type Video = {
  id: string;
  source: VideoSource;
  youtubeId?: string;
  fileName?: string;
  fileSizeBytes?: number;
  title: string;
  durationSec: number | null;
  status: VideoStatus;
  /** transcript: from captions. vision: the AI watched the video. */
  indexMethod?: "transcript" | "vision";
  error?: string;
  createdAt: number;
  /** Empty until a real index exists; searches then return sample results. */
  segments: Segment[];
  /** Example searches shown before the first search. */
  suggestions?: string[];
};

export type Match = {
  start: number;
  end: number;
  kind: SegmentKind;
  label: string;
  text: string;
  confidence: number;
};

export type Search = {
  id: string;
  videoId: string;
  query: string;
  results: Match[];
  /** True when the video has no index yet and the results are placeholders. */
  sample: boolean;
  createdAt: number;
};

export const DEMO_YOUTUBE_ID = "QL4_4GAWvPs";

export const DEFAULT_SUGGESTIONS = [
  "when they introduce the main idea",
  "the part about pricing",
  "the summary at the end",
];

export function demoTranscriptSegments(): Segment[] {
  return DEMO_TRANSCRIPT.map((line, i) => ({
    start: line.start,
    end: DEMO_TRANSCRIPT[i + 1]?.start ?? 422,
    kind: "speech",
    text: line.text,
    label: DEMO_CHAPTERS[line.chapter],
  }));
}

/** A made-up meeting recording, standing in for an upload the AI watched. */
const MEETING_SEGMENTS: Segment[] = (
  [
    [4, "visual", "Title slide: “Q4 planning: product & growth”.", "Intro"],
    [12, "speech", "Okay, let's get started. Thanks everyone for joining.", "Intro"],
    [31, "speech", "The agenda today is the roadmap, the hiring plan, and the launch date.", "Intro"],
    [65, "visual", "Slide: Q3 results. A bar chart shows sign-ups up 38% on the previous quarter.", "Q3 results"],
    [82, "speech", "Sign-ups grew thirty-eight percent last quarter, mostly from the YouTube integration.", "Q3 results"],
    [130, "speech", "Churn is still our biggest problem. People sign up, try one video, and leave.", "Q3 results"],
    [168, "visual", "Slide: the roadmap in three columns: Now, Next, Later.", "Roadmap"],
    [185, "speech", "Now is search quality. Next is team workspaces. Later is the browser extension.", "Roadmap"],
    [252, "speech", "Can we move the browser extension up? Customers keep asking for it.", "Roadmap"],
    [280, "speech", "Not without another engineer. Which brings us to hiring.", "Hiring"],
    [315, "visual", "Slide: hiring plan. Two engineers and one designer, starting in January.", "Hiring"],
    [358, "speech", "We want both engineering roles filled before the January launch.", "Hiring"],
    [404, "speech", "The launch date is January fourteenth, unless the pricing work slips.", "Launch"],
    [440, "visual", "Screen share: a draft pricing page with a Free plan and a Pro plan.", "Pricing"],
    [455, "speech", "Pro is twelve dollars a month. We're still debating an annual discount.", "Pricing"],
    [520, "speech", "My worry is the free tier is too generous. Three videos a day is a lot.", "Pricing"],
    [570, "speech", "Let's look at the usage data before we decide. I'll pull the numbers by Friday.", "Pricing"],
    [615, "visual", "Whiteboard photo: a list of action items with an owner next to each one.", "Action items"],
    [628, "speech", "Action items: the growth team owns the pricing analysis, and the hiring posts go out this week.", "Action items"],
    [690, "speech", "Anything else? No? Great, thanks everyone. Same time next week.", "Wrap-up"],
    [740, "visual", "The screen share stops and the call window closes.", "Wrap-up"],
  ] as const
).map(([start, kind, text, label], i, all) => ({
  start,
  end: all[i + 1]?.[0] ?? 768,
  kind,
  text,
  label,
}));

/** Ranks the video's index for the query, or makes placeholder results if it has none. */
export function searchVideo(video: Video, query: string): { results: Match[]; sample: boolean } {
  if (video.segments.length === 0) return { results: sampleMatches(video, query), sample: true };
  const ranked = rankByKeywords(
    video.segments.map((seg) => ({ ...seg, context: seg.label })),
    query,
    { limit: 5 },
  );
  return {
    sample: false,
    results: ranked.map(({ item, confidence }) => ({
      start: item.start,
      end: item.end,
      kind: item.kind,
      label: item.label ?? (item.kind === "visual" ? "On screen" : "Said"),
      text: item.text,
      confidence,
    })),
  };
}

/** Evenly spread placeholder results, so the flow works before search is connected. */
function sampleMatches(video: Video, query: string): Match[] {
  const duration = video.durationSec ?? 600;
  return [
    [0.18, 91, "speech"],
    [0.47, 78, "visual"],
    [0.73, 64, "speech"],
  ].map(([at, confidence, kind]) => {
    const start = Math.round(duration * (at as number));
    return {
      start,
      end: Math.min(duration, start + 12),
      kind: kind as SegmentKind,
      label: "Sample match",
      text: `Placeholder for “${query}”. Real matches appear once AI search is connected.`,
      confidence: confidence as number,
    };
  });
}

const DAY = 24 * 60 * 60 * 1000;

/** What a new user's library looks like: two indexed videos, a few past searches. */
export function seedLibrary(now: number): { videos: Video[]; searches: Search[] } {
  const videos: Video[] = [
    {
      id: "linear-algebra",
      source: "youtube",
      youtubeId: DEMO_YOUTUBE_ID,
      title: "ALL of linear algebra in 7 minutes.",
      durationSec: 422,
      status: "ready",
      indexMethod: "transcript",
      createdAt: now - 2 * DAY - 3 * 60 * 60 * 1000,
      segments: demoTranscriptSegments(),
      suggestions: ["when they explain eigenvalues", "what happens if the determinant is zero", "gaussian elimination"],
    },
    {
      id: "q4-planning",
      source: "upload",
      fileName: "q4-planning-meeting.mp4",
      fileSizeBytes: 186 * 1024 * 1024,
      title: "q4-planning-meeting",
      durationSec: 768,
      status: "ready",
      indexMethod: "vision",
      createdAt: now - 1 * DAY - 5 * 60 * 60 * 1000,
      segments: MEETING_SEGMENTS,
      suggestions: ["when they decide the launch date", "the pricing slide", "action items"],
    },
  ];

  const past: [string, string, number][] = [
    ["linear-algebra", "when they explain eigenvalues", 2 * DAY],
    ["linear-algebra", "span of two vectors", 2 * DAY - 40 * 60 * 1000],
    ["q4-planning", "when they decide the launch date", DAY + 4 * 60 * 60 * 1000],
  ];
  const searches = past.map(([videoId, query, ago], i) => ({
    id: `seed-${i}`,
    videoId,
    query,
    createdAt: now - ago,
    ...searchVideo(videos.find((v) => v.id === videoId)!, query),
  }));

  return { videos, searches };
}
