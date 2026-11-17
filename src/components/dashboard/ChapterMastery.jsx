import { Link } from "react-router-dom";

import { chapterLabel, toneFor } from "../../lib/analytics";
import Card from "../Card";

const LEGEND = [
  ["bg-emerald-500", "80%+ strong"],
  ["bg-primary", "65-79% good"],
  ["bg-amber-500", "50-64% needs work"],
  ["bg-red-500", "under 50% weak"],
];

// Accuracy per chapter, weakest first
export default function ChapterMastery({ chapters, limit = 8 }) {
  const sorted = [...chapters].sort(
    (a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts
  );
  const shown = sorted.slice(0, limit);
  const rest = sorted.length - shown.length;

  return (
    <Card className="flex min-w-0 flex-col p-4 sm:p-6">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">Chapter mastery</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Weakest chapters first</p>
        </div>
        <Link to="/revision" className="shrink-0 text-sm font-medium text-primary hover:underline">
          Revision plan
        </Link>
      </div>

      <ul className="mt-5 min-w-0 space-y-4">
        {shown.map((c) => {
          const tone = toneFor(c.accuracy);
          return (
            <li key={c.topic.id} className="w-full min-w-0">
              <div className="flex w-full min-w-0 items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">{chapterLabel(c.topic)}</span>
                <span className={`shrink-0 font-semibold ${tone.text}`}>{c.accuracy}%</span>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={c.accuracy}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${c.topic.title} accuracy`}
              >
                <div
                  className={`h-full rounded-full transition-all ${tone.bar}`}
                  style={{ width: `${Math.max(c.accuracy, 2)}%` }}
                />
              </div>
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {c.marks} / {c.maxMarks} marks · {c.attempts} answered · {tone.label}
              </p>
            </li>
          );
        })}
      </ul>

      {rest > 0 && (
        <p className="mt-4 text-xs text-muted-foreground">
          +{rest} more {rest === 1 ? "chapter" : "chapters"} in your revision plan
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1.5 pt-5 text-xs text-muted-foreground">
        {LEGEND.map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${color}`} />
            {label}
          </span>
        ))}
      </div>
    </Card>
  );
}
