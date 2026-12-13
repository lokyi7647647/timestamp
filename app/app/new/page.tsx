import type { Metadata } from "next";
import { Suspense } from "react";
import { APP_NAME } from "@/lib/config";
import { AddVideoView } from "@/components/dashboard/add-video-view";
import { AddVideoSkeleton } from "@/components/dashboard/skeletons";

export const metadata: Metadata = { title: `Add a video · ${APP_NAME}` };

export default function Page() {
  return (
    <Suspense fallback={<AddVideoSkeleton />}>
      <AddVideoView />
    </Suspense>
  );
}
