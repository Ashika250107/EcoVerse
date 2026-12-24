export function ResultSkeleton() {
  return (
    <section
      aria-label="Loading analysis results"
      className="px-4 pb-16 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="skeleton-shimmer h-44 w-full rounded-2xl border border-[#2f4a41]" />
        <div className="skeleton-shimmer h-32 w-full rounded-2xl border border-[#2f4a41]" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="skeleton-shimmer h-80 rounded-2xl border border-[#2f4a41]" />
          <div className="skeleton-shimmer h-80 rounded-2xl border border-[#2f4a41]" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="skeleton-shimmer h-64 rounded-2xl border border-[#2f4a41]" />
          <div className="skeleton-shimmer h-64 rounded-2xl border border-[#2f4a41]" />
        </div>
      </div>
    </section>
  );
}
