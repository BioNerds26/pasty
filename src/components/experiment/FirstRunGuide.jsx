// src/components/experiment/FirstRunGuide.jsx
//
// What he sees before his first trial: three steps, each with a small picture of what the step
// produces, because the words alone did not tell him what he was meant to do. Shown once per
// student and replayable from the ? button.
import { X } from "lucide-react";

import { cx } from "../../lib/utils";

// Each picture is what the end of that step looks like on the screen he is about to use.
function PictureChange() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <rect x="4" y="8" width="56" height="14" rx="4" fill="#eaf1ff" stroke="#2563eb" strokeWidth="1.5" />
      <circle cx="13" cy="15" r="4" fill="#2563eb" />
      <circle cx="13" cy="15" r="1.6" fill="#ffffff" />
      <rect x="21" y="12" width="30" height="2.4" rx="1.2" fill="#93a7c4" />
      <rect x="21" y="16.6" width="20" height="2.2" rx="1.1" fill="#c3cfe0" />
      <rect x="4" y="26" width="56" height="14" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
      <circle cx="13" cy="33" r="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="21" y="30" width="26" height="2.4" rx="1.2" fill="#93a7c4" />
      <rect x="21" y="34.6" width="16" height="2.2" rx="1.1" fill="#c3cfe0" />
      <text x="32" y="56" fontSize="9" fill="#2563eb" textAnchor="middle" fontWeight="600">
        one thing
      </text>
    </svg>
  );
}

function PictureFair() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      {[
        { y: 6, w: 34 },
        { y: 20, w: 42 },
        { y: 34, w: 30 },
      ].map((row) => (
        <g key={row.y}>
          <rect x="4" y={row.y} width="56" height="12" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="9" y={row.y + 4} width={row.w} height="2.2" rx="1.1" fill="#93a7c4" />
          <rect x="48" y={row.y + 2.5} width="7" height="7" rx="2" fill="#10b981" />
          <path d="M49.6 6.4 l1.6 1.7 2.6-2.8" stroke="#ffffff" strokeWidth="1.4" fill="none" transform={`translate(0 ${row.y})`} />
        </g>
      ))}
      <text x="32" y="58" fontSize="9" fill="#059669" textAnchor="middle" fontWeight="600">
        held the same
      </text>
    </svg>
  );
}

function PictureRun() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <rect x="6" y="8" width="12" height="34" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
      <rect x="8" y="20" width="8" height="20" rx="4" fill="#1e3a8a" />
      <rect x="26" y="14" width="32" height="3" rx="1.5" fill="#cbd5e1" />
      <circle cx="42" cy="15.5" r="5" fill="#2563eb" />
      <rect x="26" y="26" width="24" height="2.4" rx="1.2" fill="#93a7c4" />
      <rect x="26" y="31" width="18" height="2.2" rx="1.1" fill="#c3cfe0" />
      <text x="32" y="58" fontSize="9" fill="#2563eb" textAnchor="middle" fontWeight="600">
        a reading
      </text>
    </svg>
  );
}

const STEPS = [
  {
    n: 1,
    title: "Decide what you change",
    line: "One thing, and the temperatures you will test it at.",
    Picture: PictureChange,
  },
  {
    n: 2,
    title: "Decide what you measure",
    line: "One reading each time. Iodine gives you the moment the colour goes.",
    Picture: PictureChange,
  },
  {
    n: 3,
    title: "Keep everything else the same",
    line: "Hold every other row. The bar at the top shows what is held while you work.",
    Picture: PictureFair,
  },
  {
    n: 4,
    title: "Run the trial and record it",
    line: "Set the temperature, watch the tube, read the instrument, record the reading.",
    Picture: PictureRun,
  },
];

export default function FirstRunGuide({ onClose, firstRun = false, steps = STEPS }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/40 p-0 sm:items-center sm:p-6">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-border bg-card p-4 shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {firstRun ? "Before your first trial" : "How this works"}
            </p>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight">Four steps</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <ol className="mt-3 space-y-2">
          {steps.map(({ n, title, line, Picture }) => (
            <li key={n} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-muted/30 p-3">
              {/* a later experiment may pass words only, and then the row is just the words */}
              {Picture ? <Picture /> : null}
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  <span className="mr-1.5 text-muted-foreground">{n}.</span>
                  {title}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{line}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
          You can go back to any step before you run a trial. Readings you have already recorded stay
          where they are.
        </p>

        <button
          type="button"
          onClick={onClose}
          className={cx(
            "mt-3 inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          )}
        >
          {firstRun ? "Start step 1" : "Back to the experiment"}
        </button>
      </div>
    </div>
  );
}
