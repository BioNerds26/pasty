import Card from "../Card";
import { cx } from "../../lib/utils";

export default function KpiCard({ icon: Icon, label, value, sub, tone = "text-primary" }) {
  return (
    <Card className="flex flex-col justify-between gap-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span
          className={cx("flex size-9 items-center justify-center rounded-xl bg-accent", tone)}
        >
          <Icon className="size-[18px]" />
        </span>
      </div>
      <div>
        <div className="text-3xl font-semibold tracking-tight">{value}</div>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </div>
    </Card>
  );
}
