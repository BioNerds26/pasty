// src/components/experiment/RateGraph.jsx
//
// The graph for the photosynthesis lab, drawn from the student's own readings: rate in bubbles per
// minute against the distance of the lamp in cm. The axis labels carry the units, which is what the
// paper marks.
//
// The x axis is the distance, not a light intensity: nothing in this apparatus measures intensity,
// and Cambridge's own table for this experiment is a distance in cm. When two near distances come
// out at the same rate the graph draws that level stretch, because that is the plateau the student
// is meant to find for himself.
//
// Additive: the enzyme lab's PointsGraph is untouched, and this file is not used by it.
const W = 330;
const H = 214;
const PAD = { left: 36, right: 14, top: 14, bottom: 36 };
const Y_MAX = 120;
const X_MIN = 80;
const X_MAX = 200;

export default function RateGraph({ rows, plateau }) {
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const xOf = (d) => PAD.left + ((d - X_MIN) / (X_MAX - X_MIN)) * plotW;
  const yOf = (rate) => PAD.top + plotH - (Math.min(rate, Y_MAX) / Y_MAX) * plotH;

  const points = rows
    .filter((row) => row.rate !== null)
    .map((row) => ({ distanceCm: row.distanceCm, rate: row.rate, x: xOf(row.distanceCm), y: yOf(row.rate) }));

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const yTicks = [0, 30, 60, 90, 120];
  const xTicks = [80, 100, 120, 140, 160, 180, 200];

  const level =
    plateau && plateau.near && plateau.far
      ? {
          x1: xOf(plateau.near.distanceCm),
          x2: xOf(plateau.far.distanceCm),
          y: yOf((plateau.near.rate + plateau.far.rate) / 2),
        }
      : null;

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Graph of the student's own results: rate of bubble production against the distance of the lamp"
      >
        {yTicks.map((t) => (
          <g key={`y-${t}`}>
            <line x1={PAD.left} x2={W - PAD.right} y1={yOf(t)} y2={yOf(t)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={PAD.left - 6} y={yOf(t) + 3} fontSize="9" fill="#94a3b8" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <g key={`x-${t}`}>
            <line x1={xOf(t)} x2={xOf(t)} y1={H - PAD.bottom} y2={H - PAD.bottom + 4} stroke="#cbd5e1" strokeWidth="1" />
            <text x={xOf(t)} y={H - PAD.bottom + 14} fontSize="8.5" fill="#94a3b8" textAnchor="middle">
              {t}
            </text>
          </g>
        ))}

        <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth="1.2" />
        <line x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth="1.2" />
        <text x={W / 2} y={H - 4} fontSize="9" fill="#64748b" textAnchor="middle">
          distance of lamp / cm
        </text>
        <text
          x={10}
          y={PAD.top + plotH / 2}
          fontSize="9"
          fill="#64748b"
          textAnchor="middle"
          transform={`rotate(-90 10 ${PAD.top + plotH / 2})`}
        >
          rate / bubbles per min
        </text>

        {level && (
          <g>
            <line
              x1={level.x1}
              x2={level.x2}
              y1={level.y}
              y2={level.y}
              stroke="#059669"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <text x={(level.x1 + level.x2) / 2} y={level.y - 5} fontSize="8" fill="#047857" textAnchor="middle">
              level
            </text>
          </g>
        )}

        {points.length > 1 && <path d={line} fill="none" stroke="#2563eb" strokeWidth="2" />}
        {points.map((p) => (
          <circle key={`p-${p.distanceCm}`} cx={p.x} cy={p.y} r="3.6" fill="#2563eb" />
        ))}
      </svg>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
        Each point is a distance you ran. The unit belongs in the axis label, not beside every
        number.
      </p>
    </div>
  );
}
