import { cx } from "../../lib/utils";
import Card from "../Card";

// Questions answered on each of the last 7 days
export default function WeekActivity({ week, total }) {
  const max = Math.max(1, ...week.map((d) => d.count));

  return (
    <Card className="flex min-w-0 flex-col p-4 sm:p-6">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">This week</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Questions answered per day</p>
        </div>
        <span className="text-2xl font-semibold tracking-tight">{total}</span>
      </div>

      <div className="mt-6 flex h-36 items-end gap-2" role="img" aria-label={`${total} questions in the last 7 days`}>
        {week.map((d, i) => {
          const today = i === week.length - 1;
          return (
            <div key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {d.count > 0 ? d.count : ""}
              </span>
              <div
                title={`${d.label}: ${d.count}`}
                className={cx(
                  "w-full rounded-lg transition-all",
                  d.count > 0 ? (today ? "bg-primary" : "bg-primary/60") : "bg-muted"
                )}
                style={{ height: d.count > 0 ? `${Math.max(12, (d.count / max) * 100)}%` : "6px" }}
              />
              <span className={cx("text-xs", today ? "font-semibold" : "text-muted-foreground")}>
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
