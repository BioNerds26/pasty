import Card from "../Card";
import { cx } from "../../lib/utils";

// One number on the dashboard. Compact on phones so four of them fit as a 2 x 2 grid.
export default function KpiCard({ icon: Icon, label, value, sub, tone = "text-primary" }) {
  return (
    <Card className="flex min-w-0 flex-col justify-between gap-3 p-4 sm:gap-5 sm:p-6">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs text-muted-foreground sm:text-sm">{label}</span>
        <span
          className={cx(
            "flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent sm:size-9 sm:rounded-xl",
            tone
          )}
        >
          <Icon className="size-4 sm:size-[18px]" />
        </span>
      </div>
      <div className="min-w-0">
        <div className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">{value}</div>
        {sub && <p className="mt-1 line-clamp-2 break-words text-[11px] leading-snug text-muted-foreground sm:text-xs">{sub}</p>}
      </div>
    </Card>
  );
}
