import { CircleCheck, CircleDot, CircleX } from "lucide-react";

import { cx } from "../lib/utils";

const STYLES = {
  correct: {
    label: "Correct",
    icon: CircleCheck,
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  partial: {
    label: "Partial",
    icon: CircleDot,
    tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  wrong: {
    label: "Wrong",
    icon: CircleX,
    tone: "bg-red-500/15 text-red-700 dark:text-red-300",
  },
};

export default function ResultBadge({ result }) {
  const { label, icon: Icon, tone } = STYLES[result] ?? STYLES.wrong;
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        tone
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  );
}
