import Skeleton from "./Skeleton";

// Grey placeholder shaped like a question card, shown while questions load
export default function QuestionSkeleton() {
  return (
    <div role="status" aria-busy="true" className="mx-auto max-w-3xl space-y-6">
      <span className="sr-only">Loading questions…</span>

      {/* progress */}
      <div className="space-y-3">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-1 rounded-full" />
      </div>

      {/* card */}
      <div className="rounded-2xl border border-border/60 bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>
        <div className="mt-6 space-y-3">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-11/12" />
          <Skeleton className="h-5 w-2/3" />
        </div>
        <div className="mt-8 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
