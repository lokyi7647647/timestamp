import type { Metadata } from "next";
import { Suspense } from "react";
import { APP_NAME } from "@/lib/config";
import { VideoSkeleton } from "@/components/dashboard/skeletons";
import { VideoView } from "@/components/dashboard/video-view";

export const metadata: Metadata = { title: `Video · ${APP_NAME}` };

/** The video's data lives in the browser, so the client component reads the ID. */
export default function Page() {
  return (
    <Suspense fallback={<VideoSkeleton />}>
      <VideoView />
    </Suspense>
  );
}
