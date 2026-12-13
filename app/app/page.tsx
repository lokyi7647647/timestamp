import type { Metadata } from "next";
import { Suspense } from "react";
import { APP_NAME } from "@/lib/config";
import { OpenLatest } from "@/components/dashboard/open-latest";
import { VideoSkeleton } from "@/components/dashboard/skeletons";

export const metadata: Metadata = { title: APP_NAME };

/** Where sign-in lands: forwards to the latest video, or to adding the first one. */
export default function Page() {
  return (
    <Suspense fallback={<VideoSkeleton />}>
      <OpenLatest />
    </Suspense>
  );
}
