import { cx } from "../lib/utils";

export default function Card({ className, children, ...props }) {
  return (
    <div
      {...props}
      className={cx("rounded-2xl border border-border bg-card p-5 shadow-sm", className)}
    >
      {children}
    </div>
  );
}
