"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLibrary } from "@/components/dashboard/library";
import { latestVideo } from "@/components/dashboard/metrics";
import { VideoSkeleton } from "@/components/dashboard/skeletons";

/**
 * /app has no page of its own: it opens the video worked on last, or the
 * add-a-video page for someone with no videos yet. The library lives in the
 * browser, so this can only be decided here, not on the server.
 */
export function OpenLatest() {
  const { videos, searches } = useLibrary();
  const router = useRouter();
  const latest = latestVideo(videos, searches);
  const href = latest ? `/app/v/${latest.id}` : "/app/new";

  useEffect(() => {
    router.replace(href);
  }, [router, href]);

  return <VideoSkeleton />;
}
