"use client";

import type { ReactNode } from "react";
import { NewVideoCard } from "@/components/dashboard/add-video";
import { IsoScene, type Metric } from "@/components/dashboard/iso-scene";
import { useLibrary } from "@/components/dashboard/library";
import { PlusIcon, SearchIcon, SpeechIcon } from "@/components/dashboard/icons";

/** The add-a-video page, laid out like a video's page: title on the left, blocks on the right. */
export function AddVideoView() {
  const { videos, searches, usage } = useLibrary();
  const metrics: Metric[] = [
    { label: "Left today", value: usage.left, max: usage.limit, trend: null },
    { label: "Videos", value: videos.length, max: Math.max(videos.length, 6), trend: null },
    { label: "Searches", value: searches.length, max: Math.max(searches.length, 12), trend: null },
  ];
  const first = videos.length === 0;

  return (
    <div>
      <header className="hero-card relative overflow-hidden rounded-[24px] md:rounded-[30px]">
        <div className="grid md:min-h-[290px] md:grid-cols-[1.3fr_1fr]">
          <div className="relative z-10 min-w-0 px-6 pb-8 pt-6 md:px-9 md:pb-10 md:pt-8">
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/75">
              {first ? "Welcome" : "New video"}
            </p>
            <h1 className="animate-slide-in mt-4 text-[34px] font-bold leading-[1.04] tracking-[-0.035em] [text-shadow:0_2px_18px_rgb(30_50_120/0.25)] md:text-[50px]">
              {first ? (
                <>
                  Add your
                  <br />
                  first video
                </>
              ) : (
                "Add a video"
              )}
            </h1>
            <p className="mt-4 max-w-md text-[15px] font-light text-white/90">
              Paste a YouTube link or upload a file. Once it&apos;s ready, describe any moment and jump straight to it.
            </p>
          </div>
          <div className="relative hidden md:block">
            <IsoScene metrics={metrics} maxHeight={150} className="absolute bottom-3 right-5 w-[min(100%,460px)]" />
          </div>
        </div>
      </header>

      <div className="mt-8">
        <NewVideoCard />
      </div>

      {/* What happens next. */}
      <h2 className="mt-12 font-semibold tracking-[-0.02em]">How it works</h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        <Step n={1} icon={<PlusIcon className="size-5" />} title="Add a video" text="A YouTube link or a file from your computer" />
        <Step n={2} icon={<SpeechIcon className="size-5" />} title="We index it" text="From the captions, or by watching it" />
        <Step n={3} icon={<SearchIcon className="size-5" />} title="Find the moment" text="Describe it and jump to the timestamp" />
      </ol>
    </div>
  );
}

function Step({ n, icon, title, text }: { n: number; icon: ReactNode; title: string; text: string }) {
  return (
    <li className="tile flex gap-4 rounded-[22px] p-5 sm:flex-col sm:gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-ink text-white">{icon}</span>
      <span>
        <span className="block text-[11px] uppercase tracking-[0.16em] text-muted">Step {n}</span>
        <span className="mt-1 block font-semibold tracking-[-0.02em]">{title}</span>
        <span className="mt-0.5 block text-sm font-light text-muted">{text}</span>
      </span>
    </li>
  );
}
