// src/components/experiment/PointsGraph.jsx
//
// The graph is drawn from the student's own points as he records them. A "no change" reading is
// a real point, not a gap: the enzyme was denatured, so there was no time to record, and it is
// drawn on the line for the longest wait the bench allows, as an open circle, with its label
// saying what it means. A point above the axis would have no value a student could read off it.
import { NO_CHANGE_SECONDS } from "../../lib/experiments";

const W = 330;
const H = 210;
const PAD = { left: 34, right: 12, top: 14, bottom: 34 };
const Y_MAX = 130;

export default function PointsGraph({ rows }) {
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const xOf = (temp) => PAD.left + ((temp - 5) / 60) * plotW;
  const yOf = (seconds) => PAD.top + plotH - (seconds / Y_MAX) * plotH;

  const points = rows.map((row) => ({
    tempC: row.tempC,
    mean: row.mean,
    noChange: row.mean === null && row.readings.every((r) => r.noChange || r.excluded),
    // on the 120 s gridline, inside the plot: the wait was 120 s, and the label carries the rest
    y: row.mean === null ? yOf(NO_CHANGE_SECONDS) : yOf(row.mean),
    x: xOf(row.tempC),
  }));

  // The line joins the readings that have a number. A "no change" marker is detached from it: the
  // picture must not say "120 seconds" while the caption says the opposite.
  const line = points
    .filter((p) => p.mean !== null)
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const hasLine = points.filter((p) => p.mean !== null).length > 1;
  const caption =
    "Each point is a reading you recorded" +
    (points.some((p) => p.mean === null)
      ? `, and the open circle sits on the ${NO_CHANGE_SECONDS} s line because that reading was taken after ${NO_CHANGE_SECONDS} s and the iodine had still not cleared: it means "no change", not ${NO_CHANGE_SECONDS} seconds`
      : "") +
    ".";
  const yTicks = [0, 30, 60, 90, 120];
  const xTicks = [10, 20, 30, 40, 50, 60];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Graph of the student's own results: time against temperature"
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={yOf(t)} y2={yOf(t)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={PAD.left - 6} y={yOf(t) + 3} fontSize="9" fill="#94a3b8" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={xOf(t)} y={H - PAD.bottom + 13} fontSize="9" fill="#94a3b8" textAnchor="middle">
            {t}
          </text>
        ))}

        <line
          x1={PAD.left}
          x2={PAD.left}
          y1={PAD.top}
          y2={H - PAD.bottom}
          stroke="#94a3b8"
          strokeWidth="1.2"
        />
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={H - PAD.bottom}
          y2={H - PAD.bottom}
          stroke="#94a3b8"
          strokeWidth="1.2"
        />
        <text x={W / 2} y={H - 3} fontSize="9" fill="#64748b" textAnchor="middle">
          temperature / °C
        </text>
        <text x={10} y={H / 2} fontSize="9" fill="#64748b" textAnchor="middle" transform={`rotate(-90 10 ${H / 2})`}>
          time / s
        </text>

        {hasLine && <path d={line} fill="none" stroke="#2563eb" strokeWidth="2" />}

        {points.map((p) =>
          p.mean === null ? (
            <g key={`p-${p.tempC}`}>
              <circle cx={p.x} cy={p.y} r="4.5" fill="#ffffff" stroke="#2563eb" strokeWidth="2" />
              <text x={p.x} y={p.y - 8} fontSize="8.5" fill="#1d4ed8" textAnchor="middle">
                no change
              </text>
            </g>
          ) : (
            <circle key={`p-${p.tempC}`} cx={p.x} cy={p.y} r="3.6" fill="#2563eb" />
          )
        )}
      </svg>
      <p className="mt-1 text-[11px] text-muted-foreground">{caption}</p>
    </div>
  );
}
