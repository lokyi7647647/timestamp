# MVP: AI Timestamp Finder — Scaffold Plan

## Context
The client wants an MVP like vidective.com: a signed-in user gives a video (a YouTube link or an uploaded file), describes a moment in plain English, and gets every matching timestamp with a confidence score. Clicking a result jumps the built-in player to that moment. The repo is a fresh Next.js 16.5 / React 19 / Tailwind 4 app (only `app/layout.tsx`, `app/page.tsx` and `app/globals.css` exist). Neon is the backend: Postgres, Managed Better Auth, Object Storage and AI Gateway.

### Decisions confirmed with the client
- **Account required.** Sign-in with Google or email/password (Neon Auth).
- **Scope:** the 4 core features plus simple usage limits. No payments yet, but usage is recorded so Stripe can be added later.
- **Limits** (kept in one config file): 3 new videos per user per day (failed ones don't count). YouTube videos up to 60 minutes. Uploads up to 15 minutes and 500 MB, in MP4, MOV or WebM.
- **Uploads are deleted immediately** after analysis. Users replay an upload from their own computer while the page is still open. After a refresh, the results still show, but there is no player.
- **Outside services:** Vercel hosts the site. Supadata fetches YouTube transcripts. A Google Gemini API key handles the video analysis.
- A placeholder name (`Clipfinder`, set in one constant) and a clean, simple design.

## Architecture: "index once, search many"
Every video is first turned into an **index**: a list of timestamped text segments (what is said, plus what is seen when the AI has to watch the video). The index is stored in Postgres. A search sends that index and the user's description to an LLM, which returns the matches as structured JSON. Searches are cheap and can be repeated, and uploaded files can be deleted as soon as the index exists.

| Step | YouTube | Upload |
|---|---|---|
| Validate | Parse the video ID, then get its duration and title from Supadata; reject over 60 min | Browser checks type, size and duration before uploading; the server checks again |
| Ingest | Supadata transcript → `speech` segments | Browser PUTs the file to a presigned Neon Object Storage URL |
| Fallback / vision | No transcript → Gemini watches the YouTube URL directly → `speech` + `visual` segments | Server streams the object to the Gemini Files API → Gemini returns a timestamped log of speech and visuals → **delete the Neon object and the Gemini file** |
| Search | Neon AI Gateway (Gemini Flash, text only) ranks segments for the query → `[{start, end, label, confidence}]` | same |
| Player | YouTube IFrame Player API `seekTo` | `<video>` from a local `URL.createObjectURL(file)`; set `currentTime` |

Long work (vision indexing) runs in a route handler with `maxDuration = 300`, using `after()` for the background work. The client checks `videos.status` every few seconds until it is `ready` or `failed`. Transcript indexing is quick and runs inline.

## Data model (Drizzle ORM + `@neondatabase/serverless`)
The users table is managed by Neon Auth (`neon_auth` schema), and the app tables reference its user ID.
- `videos`: id, user_id, source (`youtube`|`upload`), youtube_id, title, duration_sec, status (`pending`|`indexing`|`ready`|`failed`), index_method (`transcript`|`vision`), error, created_at
- `video_segments`: id, video_id, start_sec, end_sec, kind (`speech`|`visual`), text
- `searches`: id, video_id, user_id, query, results jsonb, created_at

Usage = the number of `videos` rows with status ≠ `failed` created in the last 24 hours. A video over the limit is rejected before any AI call.

## File layout (key files)
- `lib/config.ts`: app name, limits, model IDs (from env vars)
- `lib/db/schema.ts`, `lib/db/index.ts`, `drizzle.config.ts`, plus migrations
- `lib/auth/server.ts`, `lib/auth/client.ts`: Neon Auth instances; `proxy.ts` protects `/app/**` (in Next 16, `middleware` became `proxy`, so check this in the docs)
- `lib/youtube.ts`: URL parsing, plus Supadata transcript and metadata
- `lib/storage.ts`: Neon Object Storage presign, read stream and delete
- `lib/gemini.ts`: Files API upload and vision indexing prompt → segments (Zod-validated)
- `lib/search.ts`: AI Gateway call (OpenAI-compatible endpoint) → matches (Zod-validated, timestamps clamped to the video's duration)
- `lib/limits.ts`: `assertCanCreateVideo(userId, durationSec, source)`
- `app/actions/videos.ts`: server actions `addYoutubeVideo`, `createUpload` (returns the presigned URL), `searchVideo`
- `app/api/videos/[id]/index/route.ts`: starts upload or vision indexing (`maxDuration = 300`)
- `app/api/videos/[id]/route.ts`: GET status, used for the status checks
- Pages: `app/page.tsx` (landing), `app/auth/[path]/page.tsx`, `app/app/page.tsx` (new video: YouTube/Upload tabs, plus recent videos), `app/app/v/[id]/page.tsx` (player, search box, result cards)
- `components/`: `YoutubePlayer`, `LocalVideoPlayer`, `ResultCard`, `UploadDropzone`, `SearchBox`; a `LocalFileContext` keeps the uploaded file's object URL across client navigation
- `.env.example`: `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, Neon storage credentials, `NEON_AI_GATEWAY_URL` / key, `GEMINI_API_KEY`, `SUPADATA_API_KEY`

## Build order
1. **Foundation:** read `node_modules/next/dist/docs` (per `AGENTS.md`), install Drizzle, Zod and the Neon SDKs (confirm package names in Neon's Next.js quickstart: `@neon/auth` vs `@neondatabase/auth`), config, schema and the first migration.
2. **Auth:** Neon Auth with Google and email/password; protected `/app`; sign-in and sign-up pages.
3. **YouTube path:** paste link → transcript index → search → clickable results with a seeking YouTube player.
4. **Limits:** `lib/limits.ts`, plus friendly messages in the UI ("2 of 3 videos left today").
5. **Upload path:** presigned upload with a progress bar → Gemini indexing → delete → search → local player seeking.
6. **YouTube vision fallback** for videos without captions.
7. Polish: empty, loading and error states, a mobile layout, README setup steps for the client.

## What the client must set up (I'll give click-by-click steps)
- A Neon project (us-east region) with Auth, Object Storage and AI Gateway enabled, plus $5 of AI Gateway credit
- A Google AI Studio API key (Gemini), a Supadata API key, and a Vercel account (Pro at $20/month is needed for commercial use)
- Before launch: a Google OAuth client of their own (Neon's shared Google keys are for development only)

## Risks / to verify during the build
- Whether Neon AI Gateway accepts an OpenAI-compatible request with JSON output for the chosen Gemini model. If not, fall back to calling Gemini directly.
- Vercel's 300 s limit when moving a 500 MB file to Gemini. If it is too tight, move that step into a Neon Function triggered by `storage_object_created` (15 min limit).
- Gemini model IDs come from env vars so they can change without code edits.

## Verification
- `npm run lint`, `npm run build`, and `drizzle-kit migrate` against a Neon dev branch.
- Vitest unit tests: YouTube URL parsing, the limits logic, and validation and clamping of the AI's results.
- End-to-end by hand (`npm run dev`):
  1. Sign up with email, then with Google.
  2. Paste a captioned YouTube video, search "when they mention X", and check that clicking a result seeks the player to the right moment.
  3. Try a video without captions and check that the vision fallback produces results.
  4. Upload a 2-minute MP4: check the progress bar, indexing, search and local seeking, and check in the Neon console that the bucket is empty afterwards.
  5. Rejections: a 61-minute YouTube video, a 16-minute or 600 MB upload, and a 4th video in one day. Force a failed index and check it doesn't use up quota.
