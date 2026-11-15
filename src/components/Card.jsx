import { cx } from "../lib/utils";

export default function Card({ className, children, ...props }) {
  return (
    <div
      {...props}
      className={cx("rounded-2xl border border-border/60 bg-card p-6 shadow-none", className)}
    >
      {children}
    </div>
  );
}
