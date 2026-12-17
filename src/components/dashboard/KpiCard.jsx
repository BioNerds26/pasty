import { cx } from "../../lib/utils";

// One number on the dashboard. Compact on phones so four of them fit as a 2 x 2 grid.
export default function KpiCard({ icon: Icon, label, value, sub, tone = "text-primary" }) {
  return (
    <div className="flex w-full min-w-0 flex-col justify-between gap-3 rounded-xl border border-border/60 bg-card p-3.5 sm:gap-4 sm:p-5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs text-muted-foreground sm:text-sm">{label}</span>
        <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent", tone)}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <div className="min-w-0">
        <div className="truncate text-xl font-bold tracking-tight sm:text-2xl">{value}</div>
        {sub && <p className="mt-1 line-clamp-2 break-words text-[11px] leading-snug text-muted-foreground sm:text-xs">{sub}</p>}
      </div>
    </div>
  );
}
