/** Shown while a dashboard page loads its data in the browser. */
export function AddVideoSkeleton() {
  return (
    <div className="animate-pulse" aria-label="Loading">
      <div className="h-[220px] rounded-[24px] bg-white/70 md:h-[290px] md:rounded-[30px]" />
      <div className="mt-8 h-[180px] rounded-[28px] bg-white/70" />
    </div>
  );
}

export function VideoSkeleton() {
  return (
    <div className="animate-pulse" aria-label="Loading the video">
      <div className="h-[220px] rounded-[24px] bg-white/70 md:h-[290px] md:rounded-[30px]" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="aspect-video rounded-[26px] bg-white/70" />
        <div className="h-64 rounded-[26px] bg-white/70" />
      </div>
    </div>
  );
}
