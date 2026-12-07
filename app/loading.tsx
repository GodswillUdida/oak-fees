
export default function Loading() {
  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl animate-pulse space-y-8">
        {/* Header */}
        <div className="space-y-3">
          <div className="h-8 w-48 rounded-lg bg-muted" />
          <div className="h-4 w-72 max-w-full rounded bg-muted" />
        </div>

        {/* Summary cards */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="space-y-4 rounded-xl border bg-card p-5"
            >
              <div className="h-4 w-28 rounded bg-muted" />
              <div className="h-8 w-36 rounded bg-muted" />
              <div className="h-3 w-24 rounded bg-muted" />
            </div>
          ))}
        </div>

        {/* Main content */}
        <div className="rounded-xl border bg-card p-6">
          <div className="mb-6 h-6 w-40 rounded bg-muted" />

          <div className="space-y-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="h-4 w-40 max-w-full rounded bg-muted" />
                  <div className="h-3 w-28 rounded bg-muted" />
                </div>

                <div className="h-8 w-20 rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
