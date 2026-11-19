import { cx } from "../lib/utils";

// A pulsing grey placeholder shown while real content loads
export default function Skeleton({ className, style }) {
  return <div aria-hidden="true" style={style} className={cx("animate-pulse rounded-xl bg-muted", className)} />;
}
