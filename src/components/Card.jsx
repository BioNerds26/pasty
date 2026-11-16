import { cx } from "../lib/utils";

// A hairline-bordered panel. Roomy padding by default; pass your own p-* class to change it.
export default function Card({ className, children, ...props }) {
  const ownPadding = /(^|\s)p-\d/.test(className ?? "");
  return (
    <div
      {...props}
      className={cx("rounded-2xl border border-border/60 bg-card shadow-none", !ownPadding && "p-6", className)}
    >
      {children}
    </div>
  );
}
