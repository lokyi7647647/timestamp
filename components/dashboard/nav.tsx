"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { APP_NAME } from "@/lib/config";
import type { Video } from "@/lib/library-data";
import { youtubeThumbnail } from "@/lib/youtube";
import { useLibrary } from "@/components/dashboard/library";
import { AlertIcon, DropIcon, FilmIcon, LibraryIcon, PlusIcon, Spinner } from "@/components/dashboard/icons";

/** The video open in /app/v/[id], if any. */
function currentVideoId(pathname: string) {
  const match = pathname.match(/^\/app\/v\/([^/]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

/** The demo account's picture. No sign-in yet, so it's a letter. */
export function Avatar({ className = "" }: { className?: string }) {
  return (
    <span
      title="Demo account"
      className={`grid size-11 place-items-center rounded-[14px] bg-gradient-to-br from-[#ffb1a6] to-[#ff7a6b] text-sm font-semibold text-white shadow-[0_10px_22px_-12px_rgb(255_110_95/0.9)] ${className}`}
    >
      D
    </span>
  );
}

/* --- Right rail ------------------------------------------------------------ */

const TILE = "relative grid aspect-square place-items-center rounded-[20px] transition";
const IDLE = "bg-white/25 text-ink hover:bg-white/50";

/** A frosted column of icon tiles down the right edge: account on top, logo at the foot. */
export function Rail({ children }: { children: ReactNode }) {
  return (
    <aside
      aria-label="Navigation"
      className="sticky top-3 my-3 ml-6 mr-3 hidden h-[calc(100svh-24px)] w-[176px] shrink-0 flex-col items-stretch overflow-hidden rounded-[36px] rounded-tr-[56px] border border-white/50 bg-gradient-to-b from-white/30 via-white/[0.18] to-white/10 shadow-[0_30px_70px_-50px_rgb(70_90_140/0.3)] backdrop-blur-md xl:flex"
    >
      <div className="grid place-items-center pb-6 pt-7">
        <Avatar />
      </div>
      {children}
      <Link
        href="/"
        title={APP_NAME}
        className="mx-auto mb-6 mt-3 grid size-10 shrink-0 place-items-center rounded-full bg-navy transition hover:scale-105"
      >
        <span className="size-3 rotate-45 rounded-[3px] bg-white" />
        <span className="sr-only">{APP_NAME}</span>
      </Link>
    </aside>
  );
}

export function RailSkeleton() {
  return (
    <div className="grid flex-1 animate-pulse auto-rows-min grid-cols-2 gap-3 px-5">
      {[0, 1].map((i) => (
        <div key={i} className="aspect-square rounded-[20px] bg-white/25" />
      ))}
    </div>
  );
}

export function RailNav() {
  const pathname = usePathname();
  const activeId = currentVideoId(pathname);
  const { videos, usage } = useLibrary();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const sorted = [...videos].sort((a, b) => b.createdAt - a.createdAt);
  const busy = videos.some((v) => v.status === "pending" || v.status === "indexing");

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-1 [scrollbar-width:none]">
        <nav aria-label="Dashboard" className="grid grid-cols-2 gap-3">
          {/* All the user's videos behind one tile; it opens the list below. */}
          <button
            type="button"
            title={open ? "Hide your videos" : "Show your videos"}
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className={`${TILE} ${activeId || open ? "tile-active" : IDLE}`}
          >
            <LibraryIcon className="size-7" />
            <span className="sr-only">Your videos</span>
            {videos.length > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-white/80">
                {busy ? <Spinner className="size-2.5" /> : videos.length}
              </span>
            )}
          </button>
          <Link
            href="/app/new"
            title="Add a video"
            aria-current={pathname === "/app/new" ? "page" : undefined}
            className={`${TILE} ${pathname === "/app/new" ? "tile-active" : IDLE}`}
          >
            <PlusIcon className="size-7" />
            <span className="sr-only">Add a video</span>
          </Link>
        </nav>

        {/* Grows open from zero height, so the tiles below slide in. */}
        <div
          id={listId}
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
          inert={!open}
        >
          <div className="min-h-0 overflow-hidden">
            <p className="flex items-baseline justify-between px-1 pb-3 pt-6 text-[11px] uppercase tracking-[0.16em] text-muted">
              Your videos <span className="tabular-nums">{videos.length}</span>
            </p>
            {sorted.length === 0 ? (
              <p className="px-1 text-xs font-light text-muted">Nothing yet. Add your first video.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 p-0.5">
                {sorted.map((v) => (
                  <li key={v.id}>
                    <VideoTile video={v} active={v.id === activeId} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Today's allowance, small, above the logo. */}
      <div
        className="mx-5 shrink-0 border-t border-white/40 pt-4 text-center"
        title="Videos added in the last 24 hours. Failed videos don't count."
      >
        <span className="flex justify-center gap-1.5" aria-hidden>
          {Array.from({ length: usage.limit }, (_, i) => (
            <DropIcon
              key={i}
              filled={i < usage.left}
              className={`size-3 ${i < usage.left ? "text-accent" : "text-[#c6cfe0]"}`}
            />
          ))}
        </span>
        <p className="mt-1.5 text-[11px] font-light text-muted">
          <span className="font-semibold text-navy">{usage.left}</span> of {usage.limit} left today
        </p>
      </div>
    </>
  );
}

function VideoTile({ video, active }: { video: Video; active: boolean }) {
  const busy = video.status === "pending" || video.status === "indexing";
  const thumb = video.source === "youtube" && video.youtubeId && video.status !== "failed";
  return (
    <Link
      href={`/app/v/${video.id}`}
      title={video.title}
      aria-current={active ? "page" : undefined}
      className={`group ${TILE} overflow-hidden p-1.5 ${active ? "tile-active outline-2 -outline-offset-2 outline-accent" : IDLE}`}
    >
      {thumb ? (
        <span className="relative block size-full overflow-hidden rounded-[15px]">
          <Image
            src={youtubeThumbnail(video.youtubeId!)}
            alt=""
            fill
            sizes="64px"
            className={`scale-[1.35] object-cover transition ${active ? "" : "opacity-80 group-hover:opacity-100"}`}
          />
        </span>
      ) : video.status === "failed" ? (
        <AlertIcon className="size-6" />
      ) : (
        <FilmIcon className="size-6" />
      )}
      {busy && (
        <span className="absolute inset-1.5 grid place-items-center rounded-[15px] bg-navy/50 text-white">
          <Spinner className="size-5" />
        </span>
      )}
      <span className="sr-only">{video.title}</span>
    </Link>
  );
}
