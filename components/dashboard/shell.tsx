"use client";

import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { APP_NAME, LIMITS } from "@/lib/config";
import { resetDemo, useLibrary } from "@/components/dashboard/library";
import { DropIcon } from "@/components/dashboard/icons";
import { Avatar, Rail, RailNav, RailSkeleton } from "@/components/dashboard/nav";

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="sheet mx-3 flex-1 rounded-[28px] md:mx-6 md:rounded-[36px] xl:mr-0 xl:mt-3">
          <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 md:px-7 md:pb-20 md:pt-7">{children}</div>
        </main>
        <footer className="px-5 py-6 text-center text-xs font-light text-muted">
          Demo data is saved in this browser only.{" "}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Reset the demo? Your added videos and searches will be removed.")) resetDemo();
            }}
            className="font-normal text-navy underline decoration-navy/30 underline-offset-2 hover:decoration-navy"
          >
            Reset demo data
          </button>
        </footer>
      </div>
      <Rail>
        <Suspense fallback={<RailSkeleton />}>
          <RailNav />
        </Suspense>
      </Rail>
    </div>
  );
}

/** Below xl, where there's no rail: logo, today's allowance and the account. */
function TopBar() {
  return (
    <header className="xl:hidden">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-5 md:h-24 md:px-8">
        <div className="flex items-center gap-3 md:gap-5">
          <Link href="/" title={APP_NAME} className="hidden size-10 place-items-center rounded-full bg-navy sm:grid">
            <span className="size-3 rotate-45 rounded-[3px] bg-white" />
            <span className="sr-only">{APP_NAME}</span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <Suspense fallback={<UsageMeterFrame used={0} limit={LIMITS.videosPerDay} left={null} />}>
            <UsageMeter />
          </Suspense>
          <Avatar />
        </div>
      </div>
    </header>
  );
}

function UsageMeter() {
  const { usage } = useLibrary();
  return <UsageMeterFrame used={usage.used} limit={usage.limit} left={usage.left} />;
}

function UsageMeterFrame({ used, limit, left }: { used: number; limit: number; left: number | null }) {
  return (
    <div
      className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white/70 py-2 pl-3 pr-3.5 text-xs font-light text-muted shadow-[0_8px_20px_-14px_rgb(70_90_140/0.4)] ring-1 ring-white"
      title="Videos added in the last 24 hours. Failed videos don't count."
    >
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: limit }, (_, i) => (
          <DropIcon
            key={i}
            filled={i >= used}
            className={`size-2.5 ${i >= used ? "text-accent" : "text-[#c6cfe0]"}`}
          />
        ))}
      </span>
      <span>
        <span className="font-semibold text-navy">{left ?? "–"}</span>
        <span className="hidden sm:inline"> of {limit} videos left today</span>
        <span className="sr-only sm:hidden"> videos left today</span>
      </span>
    </div>
  );
}
