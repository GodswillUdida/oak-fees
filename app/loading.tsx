
import {
  Skeleton,
} from "@/components/ui/skeleton";

function DashboardSkeletonCard() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="size-10 rounded-xl" />
      </div>

      <Skeleton className="mt-5 h-8 w-36" />
      <Skeleton className="mt-3 h-3 w-24" />
    </div>
  );
}

function TransactionSkeleton() {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-4 last:border-0">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-xl" />

        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-36 max-w-full" />
          <Skeleton className="h-3 w-24 max-w-full" />
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
    </div>
  );
}

function ContentSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-56 max-w-full" />
        </div>

        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>

      <div className="mt-6">
        {Array.from({ length: 5 }).map((_, index) => (
          <TransactionSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading dashboard"
      className="min-h-screen bg-slate-50/70"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Page heading */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-3">
            <Skeleton className="h-8 w-52 max-w-full" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>

          <Skeleton className="h-10 w-36 rounded-xl" />
        </header>

        {/* Summary */}
        <section
          aria-label="Loading summary cards"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <DashboardSkeletonCard key={index} />
          ))}
        </section>

        {/* Main dashboard content */}
        <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <ContentSkeleton />

          {/* Secondary panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="space-y-2">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>

            <div className="mt-7 space-y-5">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3">
                  <Skeleton className="size-10 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Loading indicator */}
        <div className="flex items-center justify-center gap-2 py-3">
          <span className="size-2 animate-pulse rounded-full bg-slate-400" />
          <p className="text-xs font-medium text-slate-400">
            Preparing your workspace...
          </p>
        </div>
      </div>
    </main>
  );
}
