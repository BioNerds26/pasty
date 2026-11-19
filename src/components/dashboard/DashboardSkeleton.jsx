import Card from "../Card";
import Skeleton from "../Skeleton";

// Grey placeholders shaped like the dashboard, shown while answers load
export default function DashboardSkeleton() {
  return (
    <div role="status" aria-busy="true" className="space-y-8">
      <span className="sr-only">Loading your dashboard…</span>

      {/* greeting */}
      <div className="min-w-0 space-y-3">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-48 max-w-full" />
      </div>

      {/* next action + weekly activity chart */}
      <Skeleton className="h-11 w-56 max-w-full" />
      <Card className="min-w-0">
        <Skeleton className="h-5 w-28" />
        <div className="mt-6 flex h-28 items-end gap-2">
          {[40, 70, 30, 90, 55, 20, 65].map((h, i) => (
            <Skeleton key={i} className="flex-1 rounded-lg" style={{ height: `${h}%` }} />
          ))}
        </div>
      </Card>

      {/* KPI cards */}
      <div className="grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="flex min-w-0 flex-col justify-between gap-3 p-3.5 sm:gap-4 sm:p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="size-8" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-8 w-16 sm:h-9 sm:w-20" />
              <Skeleton className="h-3 w-full max-w-32" />
            </div>
          </Card>
        ))}
      </div>

      {/* chapter mastery, then today's tasks */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6">
        <Card className="min-w-0">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-2 h-3 w-28" />
          <ul className="mt-6 space-y-5">
            {[88, 72, 64, 52, 40].map((w, i) => (
              <li key={i} className="space-y-2">
                <div className="flex justify-between gap-4">
                  <Skeleton className="h-4 w-44 max-w-[60%]" />
                  <Skeleton className="h-4 w-10" />
                </div>
                <Skeleton className="h-2 rounded-full" style={{ width: `${w}%` }} />
              </li>
            ))}
          </ul>
        </Card>
        <Card className="min-w-0">
          <Skeleton className="h-5 w-32" />
          <div className="mt-5 space-y-3">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="mt-2 h-10 w-full" />
          </div>
        </Card>
      </div>
    </div>
  );
}
